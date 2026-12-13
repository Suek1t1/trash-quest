-- Development fixtures for a fresh local game. Keep changes made to existing rows.
DO $seed$
BEGIN
  INSERT INTO public.characters
    (character_id, name, image_url, base_max_hp, base_max_mp, base_attack, base_defense)
  VALUES ('local-hero', '見習い冒険者', '/img/hero.png', 100, 30, 18, 10)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.skills (skill_id, name, mp_cost, power, unlock_level)
  VALUES ('local-skill', '冒険者の一撃', 5, 20, 1)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.character_skills (character_id, skill_id)
  VALUES ('local-hero', 'local-skill')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.items (item_id, name, description, price, image_url, heal_hp, heal_mp)
  VALUES ('local-potion', '回復薬', 'HPを20回復する。', 30, '/img/items/potion.png', 20, 0)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.enemies (enemy_id, name, image_url, base_max_hp, base_attack, base_defense)
  VALUES ('local-slime', 'スライム', '/img/enemy/slime.png', 35, 10, 5)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.stages (stage_id, chapter, stage_number, name)
  VALUES ('local-stage', 1, 1, 'はじまりの草原')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.stage_battles (id, stage_id, battle_order, enemy_id, enemy_level)
  SELECT '5749a1e2-202e-4e64-9642-615a5957a19c', 'local-stage', 1, 'local-slime', 1
  WHERE NOT EXISTS (
    SELECT 1 FROM public.stage_battles WHERE stage_id = 'local-stage' AND battle_order = 1
  )
  ON CONFLICT DO NOTHING;

  INSERT INTO public.achievements
    (achievement_id, category, title, target, reward_gold, reward_materials, reward_player_exp)
  VALUES ('local-achievement', 'cleanup', 'はじめての片付け', 1, 50, 1, 10)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.gachas (gacha_id, name, single_cost, multi_cost, is_active, sort_order, image_url)
  VALUES ('local-gacha', '冒険者召喚', 100, 1000, true, 1, '/img/gacha/gachabanner-1.png')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.gacha_pools (id, gacha_id, character_id, weight)
  SELECT '39cf4fe6-116a-4a04-abf2-22ce0ab300b7', 'local-gacha', 'local-hero', 1
  WHERE NOT EXISTS (
    SELECT 1 FROM public.gacha_pools WHERE gacha_id = 'local-gacha' AND character_id = 'local-hero'
  )
  ON CONFLICT DO NOTHING;

  INSERT INTO public.event_banners (banner_id, title, image_url, href, is_active)
  VALUES ('local-banner', '冒険者召喚', '/img/gacha/gachabanner-1.png', '/gacha', true)
  ON CONFLICT DO NOTHING;
END;
$seed$;
