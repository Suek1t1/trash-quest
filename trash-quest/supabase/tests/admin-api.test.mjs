import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

const masters = [
  "achievements", "character_skills", "characters", "enemies",
  "event_banners", "gacha_pools", "gachas", "items", "skills",
  "stage_battles", "stages",
];

function setting(name) {
  const value = process.env[name];
  assert.ok(value, `${name} を隔離したローカル環境向けに設定してください。`);
  return value;
}

function succeeded(result, operation) {
  assert.equal(result.error ? result.error.code ?? result.error.name ?? "error" : null, null, operation);
  return result.data;
}

test("ローカルのData APIが管理者本人の書き込みだけを許可する", async (t) => {
  const url = new URL(setting("ADMIN_TEST_SUPABASE_URL"));
  assert.ok(
    url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname),
    "接続先はローカルSupabaseに限ります。",
  );
  const key = setting("ADMIN_TEST_SUPABASE_KEY");
  const newClient = () => createClient(url.origin, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error" }) },
  });
  const anon = newClient();
  const member = newClient();
  const admin = newClient();
  const memberLogin = succeeded(await member.auth.signInWithPassword({
    email: setting("ADMIN_TEST_MEMBER_EMAIL"),
    password: setting("ADMIN_TEST_MEMBER_PASSWORD"),
  }), "一般ユーザーでログイン");
  const adminLogin = succeeded(await admin.auth.signInWithPassword({
    email: setting("ADMIN_TEST_EMAIL"),
    password: setting("ADMIN_TEST_PASSWORD"),
  }), "管理者でログイン");
  assert.ok(memberLogin.session && adminLogin.session, "メール認証のセッションを取得");

  assert.ok((await anon.rpc("current_user_is_admin")).error, "未認証では管理者判定RPCを呼べない");
  assert.equal(succeeded(await member.rpc("current_user_is_admin"), "一般ユーザーの権限判定"), false);
  assert.equal(succeeded(await admin.rpc("current_user_is_admin"), "管理者の権限判定"), true);

  for (const [label, client] of [["未認証", anon], ["一般ユーザー", member]]) {
    for (const table of masters) {
      succeeded(await client.from(table).select("*", { head: true }), `${label}で ${table} を読み取る`);
    }
    assert.ok((await client.schema("private").from("admin_users").select("user_id").limit(1)).error,
      `${label}から管理者一覧を取得できない`);
    assert.ok((await client.schema("private").from("admin_users").insert({ user_id: memberLogin.user.id })).error,
      `${label}から管理者権限を付与できない`);
  }

  const id = `admin-check-${randomUUID()}`;
  const skill = { skill_id: id, name: "検証スキル", mp_cost: 1, power: 10, unlock_level: 1 };
  t.after(async () => {
    succeeded(await admin.from("characters").delete().eq("character_id", id), "検証用キャラクターの後処理");
    succeeded(await admin.from("skills").delete().in("skill_id", [id, `${id}-denied`]), "検証用スキルの後処理");
  });

  const added = succeeded(await admin.from("skills").insert(skill).select().single(), "管理者がスキルを追加");
  assert.equal(added.skill_id, id);

  for (const [label, client] of [["未認証", anon], ["一般ユーザー", member]]) {
    assert.ok((await client.from("skills").insert({ ...skill, skill_id: `${id}-denied` })).error,
      `${label}では書き込みを開始できない`);
    const updated = await client.from("skills").update({ power: 99 }).eq("skill_id", id).select("skill_id");
    assert.ok(updated.error || updated.data.length === 0, `${label}では更新できない`);
    const removed = await client.from("skills").delete().eq("skill_id", id).select("skill_id");
    assert.ok(removed.error || removed.data.length === 0, `${label}では削除できない`);
    const stillPresent = succeeded(await client.from("skills").select("power").eq("skill_id", id).single(),
      `${label}がスキルを再取得`);
    assert.equal(stillPresent.power, skill.power);
  }

  const refreshed = succeeded(await admin.auth.refreshSession(), "管理者のセッションを更新");
  assert.ok(refreshed.session?.access_token, "更新したアクセストークンを取得");
  assert.equal(succeeded(await admin.rpc("current_user_is_admin"), "更新後の管理者権限判定"), true);
  const edited = succeeded(await admin.from("skills").update({ power: 12 }).eq("skill_id", id).select().single(),
    "セッション更新後に管理者がスキルを更新");
  assert.equal(edited.power, 12);
  const fresh = succeeded(await anon.from("skills").select("power").eq("skill_id", id).single(),
    "未認証の再取得に管理者の編集が反映される");
  assert.equal(fresh.power, 12);

  if (process.env.ADMIN_TEST_MANAGED === "1") {
    const { managedAdminGrant } = await import("../local-accounts.mjs");
    const grant = await managedAdminGrant(url.origin, adminLogin.user);
    try {
      grant.revoke();
      assert.equal(succeeded(await admin.rpc("current_user_is_admin"), "権限を剥奪したJWTで権限を再判定"), false);

      const denied = await admin.from("skills").update({ power: 99 }).eq("skill_id", id).select("skill_id");
      assert.ok(denied.error || denied.data.length === 0, "ログイン済みでも権限剥奪後は更新できない");
      const unchanged = succeeded(await anon.from("skills").select("power").eq("skill_id", id).single(),
        "権限剥奪後の更新でマスタが変わらない");
      assert.equal(unchanged.power, 12);
    } finally {
      grant.restore();
    }
    assert.equal(succeeded(await admin.rpc("current_user_is_admin"), "テスト用の権限を復元"), true);
  }

  const invalid = await admin.from("skills").update({ unlock_level: 0 }).eq("skill_id", id).select();
  assert.equal(invalid.error?.code, "23514", "DBが範囲外の入力を拒否する");
  const absent = succeeded(await admin.from("skills").update({ power: 1 }).eq("skill_id", `${id}-missing`).select(),
    "存在しないIDの更新結果");
  assert.deepEqual(absent, []);

  succeeded(await admin.from("characters").insert({
    character_id: id, name: "検証キャラクター", image_url: "/img/hero.png",
    base_max_hp: 100, base_max_mp: 30, base_attack: 18, base_defense: 10,
  }), "検証用キャラクターを追加");
  succeeded(await admin.from("character_skills").insert({ character_id: id, skill_id: id }), "スキルの参照を作成");
  const referenced = await admin.from("skills").delete().eq("skill_id", id).select();
  assert.equal(referenced.error?.code, "23503", "DBが参照中のスキルの削除を拒否する");

  succeeded(await admin.from("character_skills").delete().eq("character_id", id).eq("skill_id", id), "参照を解除");
  const deleted = succeeded(await admin.from("skills").delete().eq("skill_id", id).select("skill_id").single(),
    "管理者が未参照のスキルを削除");
  assert.equal(deleted.skill_id, id);
});
