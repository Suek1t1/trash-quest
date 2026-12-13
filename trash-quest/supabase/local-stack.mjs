import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

export const appDir = fileURLToPath(new URL("../", import.meta.url));

export function localCliHint(result) {
  const output = `${result.stderr ?? ""}\n${result.stdout ?? ""}`;
  const state = /SQLSTATE\s*(?:[:=]\s*)?([0-9A-Z]{5})\b/.exec(output)?.[1];

  if (result.error?.code === "ENOENT") return "PATHにSupabase CLI v3を用意してください。";
  if (["EPERM", "EACCES"].includes(result.error?.code)) return "Supabase CLIの実行権限を確認してください。";
  if (result.error?.code === "ENOBUFS") return "CLI出力が上限を超えました。Dockerの状態を確認してください。";
  if (/docker\.sock|docker daemon|docker engine|container runtime/i.test(output)) {
    return "Dockerが起動し、ローカルソケットに接続できるか確認してください。";
  }
  if (/address already in use|port is already allocated|port is in use/i.test(output)) {
    return "ローカルSupabaseで使うポートが他のプロセスと競合しています。";
  }
  if (state === "42501") return "ローカルDBがSQLの実行権限を拒否しました (42501)。";
  if (state === "23503") return "ローカルDBの外部キー制約に違反しました (23503)。";
  if (state === "23505") return "ローカルDBの一意制約に違反しました (23505)。";
  if (state === "23514") return "ローカルDBのCHECK制約に違反しました (23514)。";
  if (state === "42P01" || state === "3F000") return "必要なテーブルまたはスキーマがありません。Migrationの適用状況を確認してください。";
  if (/migration.*(?:history|not found|versions)|repair the migration/i.test(output)) {
    return "ローカルDBのMigration履歴とファイルが一致しません。履歴を確認してください。";
  }
  if (/is not running|not running supabase|connection refused|failed to connect/i.test(output)) {
    return "ローカルスタックが起動中で、接続できるか確認してください。";
  }
  return "ローカルスタックの診断には npm run local:doctor を使えます。";
}

export function runLocalCli(...args) {
  if (args.some((arg) => /^--(?:remote|linked|project-ref|db-url|workdir|stack)(?:=|$)/.test(arg))) {
    throw new Error("このコマンドはこのリポジトリのローカルスタックだけを操作できます。");
  }
  const dockerHost = process.env.DOCKER_HOST;
  if (dockerHost && !/^(unix|npipe):\/\/\//.test(dockerHost)) {
    throw new Error("Dockerはローカルのソケットを使用してください。");
  }
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(SUPABASE_|PG[A-Z])/.test(name)),
  );
  const result = spawnSync("supabase", args, { cwd: appDir, env, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  if (result.error?.code === "ENOENT") {
    throw new Error("Supabase CLI v3をインストールしてください。");
  }
  if (result.status !== 0) {
    const command = args[0] === "db" ? args.slice(0, 2).join(" ") : args[0];
    const reason = result.error?.code ?? result.signal ?? result.status ?? "不明";
    throw new Error(`Supabase CLIを実行できませんでした (${command}、${reason})。${localCliHint(result)}`);
  }
  return result.stdout;
}

export function requireCliV3() {
  const version = /^3\.\d+\.\d+(?:[-+][\w.-]+)?\b/m.exec(runLocalCli("--version"))?.[0];
  if (!version) {
    throw new Error("このコマンドはSupabase CLI v3を使用します。");
  }
  return version;
}

function loopback(value, protocols, label) {
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || !protocols.includes(url.protocol) || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    throw new Error(`ローカルSupabaseが返した ${label} はループバックURLではありません。`);
  }
  return url;
}

export function localStatus() {
  const status = parseEnv(runLocalCli("status", "-o", "env"));
  const api = loopback(status.API_URL, ["http:", "https:"], "API_URL");
  loopback(status.DB_URL, ["postgresql:", "postgres:"], "DB_URL");
  const key = status.PUBLISHABLE_KEY || status.ANON_KEY;
  if (!key) throw new Error("ローカルSupabaseの公開キーを取得できませんでした。");

  return { url: api.origin, key, secret: status.SECRET_KEY || status.SERVICE_ROLE_KEY };
}

export function verifyMasterPermissions(output) {
  let result;
  try {
    result = JSON.parse(output);
  } catch {
    throw new Error("権限監査の結果を JSON として読み取れませんでした。");
  }
  const rows = result?.rows;
  if (!Array.isArray(rows) || rows.length !== 11) {
    throw new Error("権限監査には全11マスタの結果が必要です。");
  }
  const failed = rows.filter((row) => row?.passed !== true);
  if (failed.length) {
    throw new Error(`権限監査で不合格のマスタがあります (${failed.map((row) => row?.name ?? "不明").join("、")})。`);
  }
  return rows.length;
}

export function runNode(args, env) {
  const result = spawnSync(process.execPath, args, {
    cwd: appDir,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? (result.signal === "SIGINT" ? 130 : 1);
}
