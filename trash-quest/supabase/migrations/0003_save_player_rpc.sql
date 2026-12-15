CREATE OR REPLACE FUNCTION public.save_player_state(
  p_player_id text,
  p_player_name text,
  p_favorite_player_character_id text,
  p_player_level integer,
  p_player_exp integer,
  p_gold integer,
  p_enhance_materials integer,
  p_highest_floor integer,
  p_total_cleanups integer,
  p_total_trash_collected integer,
  p_total_gacha_pulls integer,
  p_total_enhancements integer,
  p_characters jsonb,
  p_inventory jsonb,
  p_claimed_achievement_ids text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  char_item jsonb;
  inv_item jsonb;
BEGIN
  -- 1. players
  INSERT INTO public.players (
    player_id,
    player_name,
    favorite_player_character_id,
    player_level,
    player_exp,
    updated_at
  )
  VALUES (
    p_player_id,
    p_player_name,
    p_favorite_player_character_id,
    p_player_level,
    p_player_exp,
    now()
  )
  ON CONFLICT (player_id) DO UPDATE SET
    player_name = EXCLUDED.player_name,
    favorite_player_character_id = EXCLUDED.favorite_player_character_id,
    player_level = EXCLUDED.player_level,
    player_exp = EXCLUDED.player_exp,
    updated_at = now();

  -- 2. player_wallets
  INSERT INTO public.player_wallets (
    player_id,
    gold,
    enhance_materials
  )
  VALUES (
    p_player_id,
    p_gold,
    p_enhance_materials
  )
  ON CONFLICT (player_id) DO UPDATE SET
    gold = EXCLUDED.gold,
    enhance_materials = EXCLUDED.enhance_materials;

  -- 3. player_stats
  INSERT INTO public.player_stats (
    player_id,
    highest_floor,
    total_cleanups,
    total_trash_collected,
    total_gacha_pulls,
    total_enhancements
  )
  VALUES (
    p_player_id,
    p_highest_floor,
    p_total_cleanups,
    p_total_trash_collected,
    p_total_gacha_pulls,
    p_total_enhancements
  )
  ON CONFLICT (player_id) DO UPDATE SET
    highest_floor = EXCLUDED.highest_floor,
    total_cleanups = EXCLUDED.total_cleanups,
    total_trash_collected = EXCLUDED.total_trash_collected,
    total_gacha_pulls = EXCLUDED.total_gacha_pulls,
    total_enhancements = EXCLUDED.total_enhancements;

  -- 4. player_characters
  IF p_characters IS NOT NULL THEN
    FOR char_item IN SELECT * FROM jsonb_array_elements(p_characters)
    LOOP
      INSERT INTO public.player_characters (
        id,
        player_id,
        character_id,
        count,
        level,
        exp,
        party_slot
      )
      VALUES (
        char_item->>'id',
        p_player_id,
        char_item->>'character_id',
        COALESCE((char_item->>'count')::integer, 1),
        COALESCE((char_item->>'level')::integer, 1),
        COALESCE((char_item->>'exp')::integer, 0),
        CASE
          WHEN char_item->>'party_slot' IS NULL THEN NULL
          ELSE (char_item->>'party_slot')::integer
        END
      )
      ON CONFLICT (player_id, character_id) DO UPDATE SET
        count = EXCLUDED.count,
        level = EXCLUDED.level,
        exp = EXCLUDED.exp,
        party_slot = EXCLUDED.party_slot;
    END LOOP;
  END IF;

  -- 5. player_inventory
  IF p_inventory IS NOT NULL THEN
    FOR inv_item IN SELECT * FROM jsonb_array_elements(p_inventory)
    LOOP
      IF COALESCE((inv_item->>'quantity')::integer, 0) > 0 THEN
        INSERT INTO public.player_inventory (
          player_id,
          item_id,
          quantity
        )
        VALUES (
          p_player_id,
          inv_item->>'item_id',
          (inv_item->>'quantity')::integer
        )
        ON CONFLICT (player_id, item_id) DO UPDATE SET
          quantity = EXCLUDED.quantity;
      ELSE
        DELETE FROM public.player_inventory
        WHERE player_id = p_player_id
          AND item_id = inv_item->>'item_id';
      END IF;
    END LOOP;
  END IF;

  -- 6. player_achievements
  IF p_claimed_achievement_ids IS NOT NULL AND array_length(p_claimed_achievement_ids, 1) > 0 THEN
    INSERT INTO public.player_achievements (player_id, achievement_id)
    SELECT p_player_id, unnest(p_claimed_achievement_ids)
    ON CONFLICT (player_id, achievement_id) DO NOTHING;
  END IF;
END;
$$;