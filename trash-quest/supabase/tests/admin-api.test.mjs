import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";

const masters = [
  "achievements", "character_skills", "characters", "enemies",
  "event_banners", "gacha_pools", "gachas", "items", "skills",
  "stage_battles", "stages",
];

test("初期プレイヤーを同時に作成しても一組だけ作り、失敗や再実行で既存データを変えない", async (t) => {
  const { anon, member, memberLogin } = await signedInClients();
  const id = `guest-init-${randomUUID()}`;
  const args = { p_player_id: id, p_starter_character_id: null };
  t.after(async () => {
    succeeded(await anon.from("players").delete().eq("player_id", id), "検証ゲストの後処理");
  });

  const starter = succeeded(
    await anon.from("characters").select("character_id").order("character_id").limit(1).single(),
    "初期キャラクターを取得",
  );
  const invalidStarter = `missing-${randomUUID()}`;
  const denied = await anon.rpc("initialize_player", { ...args, p_player_id: memberLogin.user.id });
  assert.equal(denied.error?.code, "42501", "未認証では認証ユーザーのIDを初期化できない");
  const deniedMember = await member.rpc("initialize_player", args);
  assert.equal(deniedMember.error?.code, "42501", "認証ユーザーは別のゲストIDを初期化できない");
  const invalid = await anon.rpc("initialize_player", { ...args, p_starter_character_id: invalidStarter });
  assert.equal(invalid.error?.code, "23503", "存在しない初期キャラクターを拒否");
  const partial = succeeded(await anon.from("players").select("player_id").eq("player_id", id), "失敗後のプレイヤーを確認");
  assert.deepEqual(partial, [], "途中で失敗した作成はロールバックされる");

  const concurrent = await Promise.all(Array.from({ length: 4 }, () => (
    anon.rpc("initialize_player", { ...args, p_starter_character_id: starter.character_id })
  )));
  const created = concurrent.map((result) => succeeded(result, "同時初期化"));
  assert.equal(created.filter((value) => value === true).length, 1);
  assert.equal(created.filter((value) => value === false).length, 3);

  const player = succeeded(
    await anon.from("players").select("favorite_player_character_id").eq("player_id", id).single(),
    "初期プレイヤーを取得",
  );
  const owned = succeeded(
    await anon.from("player_characters").select("id, character_id, party_slot").eq("player_id", id).single(),
    "初期所持キャラクターを取得",
  );
  assert.deepEqual(owned, { id: player.favorite_player_character_id, character_id: starter.character_id, party_slot: 1 });
  const wallet = succeeded(
    await anon.from("player_wallets").select("gold, enhance_materials").eq("player_id", id).single(),
    "初期ウォレットを取得",
  );
  assert.deepEqual(wallet, { gold: 500, enhance_materials: 5 });
  const stats = succeeded(
    await anon.from("player_stats").select("highest_floor").eq("player_id", id).single(),
    "初期統計を取得",
  );
  assert.equal(stats.highest_floor, 1);

  succeeded(await anon.from("player_wallets").update({ gold: 731 }).eq("player_id", id), "検証用に所持金を変更");
  const retry = await anon.rpc("initialize_player", { ...args, p_starter_character_id: invalidStarter });
  assert.equal(succeeded(retry, "既存プレイヤーに対する再実行"), false);
  const currentWallet = succeeded(
    await anon.from("player_wallets").select("gold").eq("player_id", id).single(),
    "再実行後のウォレットを取得",
  );
  assert.equal(currentWallet.gold, 731);
});

function setting(name) {
  const value = process.env[name];
  assert.ok(value, `${name} を隔離したローカル環境向けに設定してください。`);
  return value;
}

function succeeded(result, operation) {
  assert.equal(result.error ? result.error.code ?? result.error.name ?? "error" : null, null, operation);
  return result.data;
}

async function signedInClients() {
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
  return { url, anon, member, admin, memberLogin, adminLogin };
}

test("ローカルのData APIが管理者本人の書き込みだけを許可する", async (t) => {
  const { url, anon, member, admin, memberLogin, adminLogin } = await signedInClients();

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

test("ローカルでアイテム・キャラクター・画像を管理し、参照と権限で保護する", async (t) => {
  const { url, anon, member, admin, adminLogin } = await signedInClients();
  const id = `admin-check-${randomUUID()}`;
  const guestId = `guest-${id}`;
  const imagePath = `items/${id}.png`;
  const bucket = "game-assets";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQ8GkAAAF8AO0p3Pl7AAAAAElFTkSuQmCC", "base64");
  const storage = admin.storage.from(bucket);
  const pngOptions = { contentType: "image/png", upsert: false };
  const imageUrl = storage.getPublicUrl(imagePath).data.publicUrl;
  const item = { item_id: id, name: "検証アイテム", description: "", price: 5, heal_hp: 2, heal_mp: 0, image_url: imageUrl };
  const character = {
    p_create: true, p_character_id: id, p_name: "検証キャラクター", p_image_url: imageUrl,
    p_base_max_hp: 10, p_base_max_mp: 8, p_base_attack: 4, p_base_defense: 3, p_skill_ids: [id],
  };
  const uploaded = new Set();
  const skills = [];
  const created = new Set();

  t.after(async () => {
    if (created.has("player")) succeeded(await anon.from("players").delete().eq("player_id", guestId), "検証ゲストの後処理");
    if (created.has("gacha")) succeeded(await admin.from("gachas").delete().eq("gacha_id", id), "検証ガチャの後処理");
    if (created.has("character")) succeeded(await admin.from("characters").delete().eq("character_id", id), "検証キャラの後処理");
    if (created.has("item")) succeeded(await admin.from("items").delete().eq("item_id", id), "検証アイテムの後処理");
    if (skills.length) succeeded(await admin.from("skills").delete().in("skill_id", skills), "検証スキルの後処理");
    if (uploaded.size) succeeded(await storage.remove([...uploaded]), "検証画像の後処理");
  });

  for (const [label, client] of [["未認証", anon], ["一般ユーザー", member]]) {
    const itemWrite = await client.from("items").insert(item);
    if (!itemWrite.error) created.add("item");
    assert.ok(itemWrite.error, `${label}はアイテムを追加できない`);
    const saved = await client.rpc("admin_save_character", character);
    if (!saved.error) created.add("character");
    assert.ok(saved.error, `${label}はキャラクター保存RPCを実行できない`);
    const path = `items/${id}-denied.png`;
    const write = await client.storage.from(bucket).upload(path, png, pngOptions);
    if (!write.error) uploaded.add(path);
    assert.ok(write.error, `${label}は画像をアップロードできない`);
  }

  for (const [path, body, options] of [
    [`items/${id}-invalid.txt`, "not an image", { contentType: "text/plain" }],
    [`items/${id}-large.png`, new Uint8Array(4 * 1024 * 1024 + 1), pngOptions],
  ]) {
    const rejected = await storage.upload(path, body, options);
    if (!rejected.error) uploaded.add(path);
    assert.ok(rejected.error, "バケットが対象外の形式・サイズを拒否する");
  }

  succeeded(await storage.upload(imagePath, png, pngOptions), "管理者が画像をアップロード");
  uploaded.add(imagePath);
  succeeded(await storage.update(imagePath, png, { contentType: "image/png" }), "管理者が検証画像を更新");
  const publicResponse = await fetch(imageUrl, { redirect: "error" });
  assert.equal(publicResponse.status, 200, "公開URLで画像を取得");
  assert.deepEqual(Buffer.from(await publicResponse.arrayBuffer()), png);

  succeeded(await admin.from("items").insert(item), "管理者がアイテムを追加");
  created.add("item");
  assert.equal((await admin.from("items").insert(item)).error?.code, "23505", "同じアイテムIDを拒否");
  succeeded(await admin.from("items").update({ price: 8 }).eq("item_id", id).select().single(), "管理者がアイテムを更新");
  const shop = succeeded(await anon.from("items").select("price, image_url").eq("item_id", id).single(), "ショップの再取得");
  assert.deepEqual(shop, { price: 8, image_url: imageUrl });

  for (const skillId of [id, `${id}-second`]) {
    succeeded(await admin.from("skills").insert({ skill_id: skillId, name: "紐付け検証", mp_cost: 0, power: 1, unlock_level: 1 }), "紐付け用スキルを追加");
    skills.push(skillId);
  }
  assert.equal(succeeded(await admin.rpc("admin_save_character", character), "管理者が紐付け付きでキャラクターを追加"), id);
  created.add("character");
  const edited = { ...character, p_create: false, p_name: "更新済みキャラクター", p_skill_ids: skills };
  succeeded(await admin.rpc("admin_save_character", edited), "管理者が複数スキルを含めて編集");
  const currentImage = "/img/hero.png";
  succeeded(await admin.from("characters").update({ image_url: currentImage }).eq("character_id", id), "編集開始後に画像が変更された状態を作る");
  const keepImage = { ...edited, p_name: "画像を維持して更新", p_image_url: null };
  succeeded(await admin.rpc("admin_save_character", keepImage), "画像はDBの現在値を維持して編集");
  assert.ok((await member.rpc("admin_save_character", keepImage)).error, "一般ユーザーの画像維持RPCを拒否");
  assert.equal((await admin.rpc("admin_save_character", { ...character, p_image_url: null })).error?.code, "22023");
  assert.equal((await admin.rpc("admin_save_character", { ...edited, p_image_url: "" })).error?.code, "22023");
  const invalid = await admin.rpc("admin_save_character", {
    ...keepImage, p_name: "保存されない名前", p_skill_ids: [`${id}-missing`],
  });
  assert.equal(invalid.error?.code, "23503", "存在しないスキルを拒否");
  assert.equal((await admin.rpc("admin_save_character", { ...edited, p_character_id: `${id}-missing` })).error?.code, "P0002");

  const visible = succeeded(await anon.from("characters").select("name, image_url").eq("character_id", id).single(), "ゲーム側でキャラクターを再取得");
  assert.deepEqual(visible, { name: keepImage.p_name, image_url: currentImage });
  const links = succeeded(await anon.from("character_skills").select("skill_id").eq("character_id", id).order("skill_id"), "ゲーム側でスキル紐付けを再取得");
  assert.deepEqual(links.map(({ skill_id }) => skill_id), [...skills].sort(), "更新失敗時に既存の紐付けも保持");

  for (const [label, client] of [["未認証", anon], ["一般ユーザー", member]]) {
    const writes = [
      ["アイテム更新", await client.from("items").update({ price: 99 }).eq("item_id", id).select()],
      ["アイテム削除", await client.from("items").delete().eq("item_id", id).select()],
      ["キャラクター更新", await client.from("characters").update({ name: "保存不可" }).eq("character_id", id).select()],
      ["キャラクター削除", await client.from("characters").delete().eq("character_id", id).select()],
    ];
    for (const [action, result] of writes) {
      assert.ok(result.error || result.data.length === 0, `${label}の${action}を拒否`);
    }
    assert.ok((await client.rpc("admin_save_character", edited)).error, `${label}の更新RPCを拒否`);
    const unauthorizedStorage = client.storage.from(bucket);
    assert.ok((await unauthorizedStorage.update(imagePath, png, { contentType: "image/png" })).error,
      `${label}の画像更新を拒否`);
    const removed = await unauthorizedStorage.remove([imagePath]);
    assert.ok(removed.error || removed.data.length === 0, `${label}の画像削除を拒否`);
    assert.equal((await fetch(imageUrl, { redirect: "error" })).status, 200, "画像が削除されていない");
  }

  succeeded(await anon.from("players").insert({ player_id: guestId, player_name: "参照検証" }), "隔離したゲストを作成");
  created.add("player");
  succeeded(await anon.from("player_characters").insert({ id, player_id: guestId, character_id: id }), "所持キャラ参照を作成");
  succeeded(await anon.from("player_inventory").insert({ player_id: guestId, item_id: id, quantity: 1 }), "所持品参照を作成");
  assert.equal((await admin.from("characters").delete().eq("character_id", id).select()).error?.code, "23503", "所持キャラ参照で削除を拒否");
  assert.equal((await admin.from("items").delete().eq("item_id", id).select()).error?.code, "23503", "所持品参照で削除を拒否");
  succeeded(await anon.from("players").delete().eq("player_id", guestId), "検証ゲストを削除");
  created.delete("player");

  succeeded(await admin.from("gachas").insert({ gacha_id: id, name: "参照検証", single_cost: 1, multi_cost: 10 }), "検証ガチャを追加");
  created.add("gacha");
  succeeded(await admin.from("gacha_pools").insert({ gacha_id: id, character_id: id }), "排出枠参照を作成");
  assert.equal((await admin.from("characters").delete().eq("character_id", id).select()).error?.code, "23503", "ガチャ枠の連鎖削除を拒否");
  const pool = succeeded(await anon.from("gacha_pools").select("character_id").eq("gacha_id", id).single(), "ガチャ枠が残る");
  assert.equal(pool.character_id, id);
  succeeded(await admin.from("gachas").delete().eq("gacha_id", id), "検証ガチャを削除");
  created.delete("gacha");

  if (process.env.ADMIN_TEST_MANAGED === "1") {
    const { managedAdminGrant } = await import("../local-accounts.mjs");
    const grant = await managedAdminGrant(url.origin, adminLogin.user);
    try {
      grant.revoke();
      const itemWrite = await admin.from("items").update({ price: 99 }).eq("item_id", id).select();
      assert.ok(itemWrite.error || itemWrite.data.length === 0, "剥奪後はアイテムを更新できない");
      assert.ok((await admin.rpc("admin_save_character", edited)).error, "剥奪後はキャラクターを保存できない");
      const path = `items/${id}-revoked.png`;
      const write = await storage.upload(path, png, pngOptions);
      if (!write.error) uploaded.add(path);
      assert.ok(write.error, "剥奪後は画像をアップロードできない");
    } finally {
      grant.restore();
    }
  }

  const removedCharacter = succeeded(await admin.from("characters").delete().eq("character_id", id).select().single(), "未参照のキャラクターを削除");
  assert.equal(removedCharacter.character_id, id);
  created.delete("character");
  const removedItem = succeeded(await admin.from("items").delete().eq("item_id", id).select().single(), "未参照のアイテムを削除");
  assert.equal(removedItem.item_id, id);
  created.delete("item");
  assert.equal((await fetch(imageUrl, { redirect: "error" })).status, 200, "マスタの削除から画像への連鎖削除はない");
});
