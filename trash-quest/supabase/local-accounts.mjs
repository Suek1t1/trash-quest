import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { localStatus, requireCliV3, runLocalCli } from "./local-stack.mjs";

const accountDir = new URL("./.local/", import.meta.url);
const accountFile = new URL("test-accounts.json", accountDir);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readAccounts() {
  const saved = await readFile(accountFile, "utf8");
  let accounts;
  try {
    accounts = JSON.parse(saved);
  } catch {
    throw new Error("supabase/.local/test-accounts.jsonを解析できませんでした。");
  }
  for (const role of ["admin", "member"]) {
    const account = accounts?.[role];
    const emailPattern = new RegExp(`^trash-quest-test-${role}-[a-f0-9-]{36}@example\\.com$`);
    if (!emailPattern.test(account?.email) || typeof account?.password !== "string" || !account.password) {
      throw new Error("supabase/.local/test-accounts.jsonに有効なローカルテスト資格情報がありません。");
    }
  }
  return accounts;
}

function newCredentials(role) {
  return {
    email: `trash-quest-test-${role}-${randomUUID()}@example.com`,
    password: `A1!${randomBytes(24).toString("base64url")}`,
  };
}

async function getOrWriteAccounts() {
  try {
    return await readAccounts();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  await mkdir(accountDir, { recursive: true, mode: 0o700 });
  const accounts = { admin: newCredentials("admin"), member: newCredentials("member") };
  try {
    await writeFile(accountFile, JSON.stringify(accounts, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    return accounts;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    return readAccounts();
  }
}

function makeClient(url, key) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error" }) },
  });
}

async function ensureUser(authAdmin, authUser, credentials, label) {
  const login = await authUser.signInWithPassword(credentials);
  if (login.data.user) return login.data.user;
  if (login.error?.code !== "invalid_credentials") {
    throw new Error(`${label}のローカルテスト認証に失敗しました (${login.error?.code ?? "不明"})。`);
  }

  const created = await authAdmin.createUser({ ...credentials, email_confirm: true });
  if (created.data.user) return created.data.user;
  if (["email_exists", "user_already_exists"].includes(created.error?.code)) {
    // A concurrent setup may have created the account. Never reset its password.
    const retry = await authUser.signInWithPassword(credentials);
    if (retry.data.user) return retry.data.user;
  }
  throw new Error(`${label}のローカルテストユーザーを用意できませんでした (${created.error?.code ?? "不明"})。`);
}

function grantLocalAdmin(userId) {
  if (!uuid.test(userId)) throw new Error("ローカルテストユーザーのUUIDを確認できませんでした。");
  // No cloud-target option is passed. CLI v3 resolves this to the local stack.
  runLocalCli(
    "db", "query",
    `INSERT INTO private.admin_users (user_id) VALUES ('${userId}') ON CONFLICT (user_id) DO NOTHING;`,
  );
}

export async function ensureLocalTestAccounts(local) {
  if (!local.secret) throw new Error("ローカルSupabaseの管理用キーを取得できませんでした。");

  const accounts = await getOrWriteAccounts();
  const authAdmin = makeClient(local.url, local.secret).auth.admin;
  const admin = await ensureUser(authAdmin, makeClient(local.url, local.key).auth, accounts.admin, "管理者");
  await ensureUser(authAdmin, makeClient(local.url, local.key).auth, accounts.member, "一般ユーザー");
  grantLocalAdmin(admin.id);
  return accounts;
}

export async function managedAdminGrant(url, user) {
  requireCliV3();
  const accounts = await readAccounts();
  if (url !== localStatus().url || user.email !== accounts.admin.email || !uuid.test(user.id)) {
    throw new Error("権限剥奪の検証は、このプロジェクトが生成したローカル管理者に限ります。");
  }
  return {
    revoke: () => runLocalCli("db", "query", `DELETE FROM private.admin_users WHERE user_id = '${user.id}';`),
    restore: () => grantLocalAdmin(user.id),
  };
}
