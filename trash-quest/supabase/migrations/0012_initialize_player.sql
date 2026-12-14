CREATE FUNCTION public.initialize_player(p_player_id text, p_starter_character_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  starter_row_id text;
BEGIN
  IF NOT COALESCE(public.can_access_player(p_player_id), false) THEN
    RAISE EXCEPTION 'Player access denied' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.players (player_id, player_name, player_level, player_exp)
  VALUES (p_player_id, '冒険者', 1, 0)
  ON CONFLICT (player_id) DO NOTHING;

  -- An existing player or concurrent winner keeps all of their data.
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO public.player_wallets (player_id, gold, enhance_materials)
  VALUES (p_player_id, 500, 5);

  INSERT INTO public.player_stats (
    player_id, highest_floor, total_cleanups, total_trash_collected, total_gacha_pulls, total_enhancements
  )
  VALUES (p_player_id, 1, 0, 0, 0, 0);

  IF p_starter_character_id IS NOT NULL THEN
    starter_row_id := pg_catalog.gen_random_uuid()::text;

    INSERT INTO public.player_characters (id, player_id, character_id, count, level, exp, party_slot)
    VALUES (starter_row_id, p_player_id, p_starter_character_id, 1, 1, 0, 1);

    UPDATE public.players
    SET favorite_player_character_id = starter_row_id
    WHERE player_id = p_player_id;
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.initialize_player(text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.initialize_player(text, text) TO anon, authenticated;
