-- NULL keeps the stored image on update. The existing RPC signature and grants are preserved.
CREATE OR REPLACE FUNCTION public.admin_save_character(
  p_create boolean,
  p_character_id text,
  p_name text,
  p_image_url text,
  p_base_max_hp integer,
  p_base_max_mp integer,
  p_base_attack integer,
  p_base_defense integer,
  p_skill_ids text[]
)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  saved_image_url text;
BEGIN
  IF NOT (SELECT private.is_admin()) THEN
    RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501';
  END IF;

  IF p_create IS NULL
    OR COALESCE(btrim(p_character_id), '') = ''
    OR COALESCE(btrim(p_name), '') = ''
    OR (p_create AND p_image_url IS NULL)
    OR (p_image_url IS NOT NULL AND btrim(p_image_url) = '')
    OR num_nonnulls(p_base_max_hp, p_base_max_mp, p_base_attack, p_base_defense) <> 4
    OR p_base_max_hp < 1 OR p_base_max_mp < 0 OR p_base_attack < 0 OR p_base_defense < 0
    OR p_skill_ids IS NULL OR array_position(p_skill_ids, NULL) IS NOT NULL
  THEN
    RAISE EXCEPTION 'Invalid character fields' USING ERRCODE = '22023';
  END IF;

  IF p_create THEN
    INSERT INTO public.characters
      (character_id, name, image_url, base_max_hp, base_max_mp, base_attack, base_defense)
    VALUES
      (p_character_id, p_name, p_image_url, p_base_max_hp, p_base_max_mp, p_base_attack, p_base_defense);
  ELSE
    -- This update locks the parent row until the skill changes are complete.
    UPDATE public.characters AS character
    SET name = p_name, image_url = COALESCE(p_image_url, character.image_url), base_max_hp = p_base_max_hp,
        base_max_mp = p_base_max_mp, base_attack = p_base_attack, base_defense = p_base_defense
    WHERE character.character_id = p_character_id
    RETURNING character.image_url INTO saved_image_url;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Character not found' USING ERRCODE = 'P0002';
    END IF;
    IF COALESCE(btrim(saved_image_url), '') = '' THEN
      RAISE EXCEPTION 'Character image is required' USING ERRCODE = '22023';
    END IF;
  END IF;

  DELETE FROM public.character_skills
  WHERE character_id = p_character_id AND NOT (skill_id = ANY (p_skill_ids));

  INSERT INTO public.character_skills (character_id, skill_id)
  SELECT p_character_id, selected.skill_id FROM unnest(p_skill_ids) AS selected(skill_id)
  ON CONFLICT (character_id, skill_id) DO NOTHING;

  RETURN p_character_id;
END;
$$;
