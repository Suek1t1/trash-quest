-- Shared game-master snapshot, 2026-12-13T13:55:43Z. Public game content only.
-- Existing rows are preserved. Missing master rows are inserted in foreign-key order.
-- Images that match committed assets use local paths; character GIFs use public Storage.
-- Battle IDs use UUIDv5 (URL namespace, https://github.com/Suek1t1/trash-quest/stage_battles/<source-id>).
DO $seed$
BEGIN
  INSERT INTO public.characters (character_id, name, image_url, base_max_hp, base_max_mp, base_attack, base_defense)
  VALUES
    ('annette', 'アネット', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/annette.gif', 44, 25, 7, 3),
    ('blaze', 'ブレイズ', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/blaze.gif', 58, 15, 8, 4),
    ('cordelia', 'コーデリア', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/cordelia.gif', 35, 25, 9, 2),
    ('isolde', 'イゾルデ', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/isolde.gif', 38, 30, 8, 2),
    ('lark', 'ラーク', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/lark.gif', 52, 20, 7, 3),
    ('louise', 'ルイーゼ', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/louise.gif', 36, 55, 9, 2),
    ('megumin', 'めぐみん', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/megumin.gif', 28, 65, 10, 1),
    ('raphtalia', 'ラフタリア', 'https://mjdkcmrspygxdhsevhdk.supabase.co/storage/v1/object/public/game-assets/characters/raphtalia.gif', 42, 30, 6, 3)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.skills (skill_id, name, mp_cost, power, unlock_level)
  VALUES
    ('biririn', 'ビリリン', 10, 20, 17),
    ('boa', 'ボワ', 10, 20, 13),
    ('darudaru', 'ダルダル', 10, 0, 21),
    ('dodoodo', 'ドドード', 10, 20, 18),
    ('frizz', 'フリッズ', 10, 20, 15),
    ('gussurin', 'グッスリン', 10, 0, 19),
    ('guttarin', 'グッタリン', 10, 0, 20),
    ('mukiki', 'ムキキ', 10, 0, 14),
    ('zabaan', 'ザバーン', 10, 20, 16)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.items (item_id, name, description, price, image_url, heal_hp, heal_mp)
  VALUES
    ('dirtyBottle', '表面が汚い瓶', '相手にランダムな属性のダメージ', 200, '/img/items/DirtyBottle.png', 0, 0),
    ('earthBottle', '地震の入った瓶', '相手に地面属性のダメージ', 300, '/img/items/EarthquakeBottle.png', 0, 0),
    ('herb', '薬草', 'HPを25回復', 100, '/img/items/herbs.png', 0, 0),
    ('match', 'マジカルマッチ', '相手に炎属性のダメージを与える', 300, '/img/items/MagicalMatch.png', 0, 0),
    ('poisonBottle', '毒の入った瓶', '相手を毒にする(毎ターンダメージ)', 250, '/img/items/PoisonBottle.png', 0, 0),
    ('potion', 'ポーション', 'HPを60回復', 250, '/img/items/potion.png', 60, 0),
    ('shield', '守護の盾', '次の攻撃を無効化', 500, '/img/items/shield.png', 0, 0),
    ('snowBottle', '冷気の入った瓶', '相手に氷属性のダメージ', 300, '/img/items/SnowBottle.png', 0, 0),
    ('thunderBottle', '雷雲の入った瓶', '相手に雷属性のダメージ', 300, '/img/items/LightingBottle.png', 0, 0),
    ('waterBottle', '池の入った瓶', '相手に水属性のダメージ', 300, '/img/items/WaterBottle.png', 0, 0)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.enemies (enemy_id, name, image_url, base_max_hp, base_attack, base_defense)
  VALUES
    ('dark_hero', '闇の勇者', '/img/enemy/dark_hero.png', 320, 38, 15),
    ('goblin', 'ゴブリン', '/img/enemy/goblin.png', 120, 40, 14),
    ('slime', 'スライム', '/img/enemy/slime.png', 50, 14, 2)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.stages (stage_id, chapter, stage_number, name)
  VALUES
    ('1-1', 1, 1, '砂嵐の階層・入口'),
    ('1-2', 1, 2, '砂嵐の階層・深部'),
    ('2-1', 2, 1, '闇の領域')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.achievements (achievement_id, category, title, target, reward_gold, reward_materials, reward_player_exp)
  VALUES
    ('char_lv10_1', '育成', '一人前の冒険者', 1, 500, 5, 100),
    ('char_lv100_5', '育成', '伝説の英雄団', 5, 3000, 30, 500),
    ('char_lv50_3', '育成', '精鋭パーティー', 3, 1500, 15, 300),
    ('clean_5', '掃除', 'お掃除習慣', 5, 1000, 10, 150),
    ('clean_first', '掃除', 'はじめてのお掃除', 1, 300, 3, 50),
    ('floor_3', '冒険', 'ダンジョン探索者', 3, 800, 8, 120),
    ('floor_5', '冒険', '深淵の踏破者', 5, 2500, 25, 400),
    ('gacha_10', 'ガチャ', '召喚士', 10, 1000, 10, 150),
    ('owned_3', 'ガチャ', '仲間との出会い', 3, 600, 5, 100),
    ('trash_100', '掃除', '魔物バスター', 100, 1500, 15, 200)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.gachas (gacha_id, name, single_cost, multi_cost, is_active, sort_order, image_url)
  VALUES
    ('hero-festival', 'リリース記念！英雄祭', 300, 2700, true, 1, '/img/gacha/gachabanner-1.png'),
    ('magic-pickup', '属性魔導士ピックアップ', 1, 1, true, 2, '/img/gacha/gachabanner-1.png')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.event_banners (banner_id, title, image_url, href, is_active)
  VALUES
    ('banner_mirror_corridor', '鏡影の回廊 特別編 — ハーフアニバーサリー前夜祭！', '/img/event/event-1.jpeg', '/clean', true),
    ('banner_phantom_troupe', '闇に蠢く影 幻影旅団 ピックアップ', '/img/event/event-3.jpeg', '/gacha', true),
    ('banner_pickup_raftalia', '森の守り人 ラフタリア ★5 ピックアップ', '/img/event/event-2.jpeg', '/gacha', true)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.character_skills (id, character_id, skill_id)
  VALUES
    ('02797be1-985d-42ba-b297-fbe0e68f371e', 'annette', 'mukiki'),
    ('2856aad4-1abb-47c8-a442-e49735ed8d74', 'louise', 'zabaan'),
    ('2c33b15a-51a6-407c-bf9c-5bd6021032d1', 'cordelia', 'guttarin'),
    ('3a4533ba-cb0e-4fe6-8079-f3bca04500b1', 'louise', 'boa'),
    ('473db17f-4b98-497f-a130-ea45104d5de8', 'isolde', 'gussurin'),
    ('4f05d91f-373c-4e2a-9039-ee908b467442', 'blaze', 'boa'),
    ('5b7484e4-00f3-4a40-bdac-1cf0d87a77ed', 'louise', 'biririn'),
    ('6c509083-eefd-4c72-bec1-6575a3f21b19', 'megumin', 'boa'),
    ('752d718b-3c26-47c6-b633-d7ee1c900dc8', 'blaze', 'mukiki'),
    ('88ea53e5-119e-4199-a748-1ac22e0a4df5', 'megumin', 'biririn'),
    ('8ed99479-8c12-4263-b55c-67ce082d3eb1', 'isolde', 'frizz'),
    ('9aecdccd-447c-4532-b588-ed2203d828b5', 'annette', 'gussurin'),
    ('9f8b84b3-1e7c-48c8-8e98-50ca3df25578', 'raphtalia', 'mukiki'),
    ('be8052c1-0aef-4a8d-a45f-7d602ce97308', 'annette', 'darudaru'),
    ('c23b0c45-52ce-4b30-8e49-cd100e0c2b77', 'lark', 'mukiki'),
    ('caca9370-e0e1-4a6c-a8da-51e5fb60e30e', 'lark', 'dodoodo'),
    ('ce80a879-0db1-46cc-a540-09fcaca6eb1d', 'cordelia', 'darudaru'),
    ('d421b32b-4f7d-473b-9a4f-240500a44b3b', 'megumin', 'frizz'),
    ('ebb90bbd-0f81-4233-8223-e9efb2b8fecf', 'raphtalia', 'zabaan')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.stage_battles (id, stage_id, battle_order, enemy_id, enemy_level)
  SELECT incoming.id, incoming.stage_id, incoming.battle_order, incoming.enemy_id, incoming.enemy_level
  FROM jsonb_populate_recordset(NULL::public.stage_battles, $rows$[
    {"id":"c2d99a41-6cb8-52d8-9aa7-132be86901af","stage_id":"1-1","battle_order":1,"enemy_id":"slime","enemy_level":1},
    {"id":"e64867a1-6511-5393-8986-2d5645567d38","stage_id":"1-1","battle_order":2,"enemy_id":"slime","enemy_level":2},
    {"id":"b00a8f60-0d35-5b34-aac3-1d34f0ec4716","stage_id":"1-1","battle_order":3,"enemy_id":"goblin","enemy_level":3},
    {"id":"4c47453f-1a03-5fc7-a175-aef28e61adeb","stage_id":"1-2","battle_order":1,"enemy_id":"slime","enemy_level":3},
    {"id":"a0dcb243-4ec7-5395-81e5-c8cd74ac7d63","stage_id":"1-2","battle_order":2,"enemy_id":"goblin","enemy_level":4},
    {"id":"25b9b739-5812-5430-948e-f7f922573875","stage_id":"1-2","battle_order":3,"enemy_id":"dark_hero","enemy_level":5},
    {"id":"228304e7-3bd9-547e-9599-446fb6a013c2","stage_id":"2-1","battle_order":1,"enemy_id":"goblin","enemy_level":6},
    {"id":"7c750882-8625-5fba-9151-11c40b84e50c","stage_id":"2-1","battle_order":2,"enemy_id":"goblin","enemy_level":7},
    {"id":"85eecb7e-0a19-5354-be4c-30c1b75fc172","stage_id":"2-1","battle_order":3,"enemy_id":"dark_hero","enemy_level":8}
  ]$rows$::jsonb) AS incoming
  WHERE NOT EXISTS (
    SELECT 1 FROM public.stage_battles AS existing
    WHERE existing.stage_id = incoming.stage_id
      AND existing.battle_order = incoming.battle_order
  )
  ON CONFLICT DO NOTHING;

  INSERT INTO public.gacha_pools (id, gacha_id, character_id, weight)
  SELECT incoming.id, incoming.gacha_id, incoming.character_id, incoming.weight
  FROM jsonb_populate_recordset(NULL::public.gacha_pools, $rows$[
    {"id":"1c4f7bba-d6be-4773-8a65-8a722e10c213","gacha_id":"magic-pickup","character_id":"megumin","weight":35},
    {"id":"1f27951c-0c7e-4827-a8c3-f8ea9000bf32","gacha_id":"magic-pickup","character_id":"cordelia","weight":5},
    {"id":"2634a702-be5b-4af5-bd98-2cbcfdbb5742","gacha_id":"hero-festival","character_id":"cordelia","weight":15},
    {"id":"309209af-7aea-4af2-88d5-21da10c3e92a","gacha_id":"hero-festival","character_id":"isolde","weight":10},
    {"id":"430cda4d-e746-40b4-a656-bf2d2aceab10","gacha_id":"magic-pickup","character_id":"isolde","weight":10},
    {"id":"44cdfc66-f17f-453b-a115-a958a93ed84c","gacha_id":"magic-pickup","character_id":"raphtalia","weight":5},
    {"id":"57dfbcb7-a45d-4dda-b164-3d1d055ec8c5","gacha_id":"hero-festival","character_id":"raphtalia","weight":15},
    {"id":"74e9d2d0-d8be-407a-ae8a-360369f1f730","gacha_id":"hero-festival","character_id":"blaze","weight":15},
    {"id":"982f2104-bd9b-4226-89ad-092547f149ab","gacha_id":"hero-festival","character_id":"megumin","weight":10},
    {"id":"9e8f5b24-7c1e-4033-9a35-434915a86419","gacha_id":"hero-festival","character_id":"annette","weight":10},
    {"id":"aa82a55e-eb13-488e-a18d-155bc58f8729","gacha_id":"hero-festival","character_id":"louise","weight":10},
    {"id":"c2d0ac01-1b6c-4434-b2e5-ecbf50817d71","gacha_id":"magic-pickup","character_id":"annette","weight":10},
    {"id":"d633a11c-31a7-4193-b7a7-70ddb248fcfc","gacha_id":"hero-festival","character_id":"lark","weight":15},
    {"id":"d84e72f9-d3d7-4c92-aea9-59b8b76d806d","gacha_id":"magic-pickup","character_id":"louise","weight":35}
  ]$rows$::jsonb) AS incoming
  WHERE NOT EXISTS (
    SELECT 1 FROM public.gacha_pools AS existing
    WHERE existing.gacha_id = incoming.gacha_id
      AND existing.character_id = incoming.character_id
  )
  ON CONFLICT DO NOTHING;
END;
$seed$;
