-- Apply only to a fresh, unseeded local stack with migrations 0001–0003.
DO $legacy$
DECLARE
  master_name text;
  has_rows boolean;
BEGIN
  IF to_regnamespace('private') IS NOT NULL THEN
    RAISE EXCEPTION 'The administrator migrations must not be present in this fixture';
  END IF;

  FOREACH master_name IN ARRAY ARRAY[
    'achievements', 'character_skills', 'characters', 'enemies',
    'event_banners', 'gacha_pools', 'gachas', 'items', 'skills',
    'stage_battles', 'stages'
  ]
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', master_name) INTO has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'The legacy fixture requires empty master tables';
    END IF;
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL USING (true) WITH CHECK (true)',
      'allow_all_' || master_name, master_name
    );
    EXECUTE format('GRANT ALL ON TABLE public.%I TO anon, authenticated', master_name);
  END LOOP;

  ALTER TABLE public.character_skills ALTER COLUMN id DROP DEFAULT;
  ALTER TABLE public.character_skills ALTER COLUMN id TYPE text USING id::text;
  ALTER TABLE public.character_skills ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;

  ALTER TABLE public.stage_battles ALTER COLUMN id DROP DEFAULT;
  ALTER TABLE public.stage_battles ALTER COLUMN id TYPE text USING id::text;
  ALTER TABLE public.stage_battles
    ALTER COLUMN id SET DEFAULT gen_random_uuid()::text,
    ALTER COLUMN battle_order DROP DEFAULT,
    ADD UNIQUE (stage_id, battle_order),
    ADD CHECK (battle_order BETWEEN 1 AND 3);

  ALTER TABLE public.gacha_pools ALTER COLUMN id DROP DEFAULT;
  ALTER TABLE public.gacha_pools ALTER COLUMN id TYPE text USING id::text;
  ALTER TABLE public.gacha_pools
    ALTER COLUMN id SET DEFAULT gen_random_uuid()::text,
    DROP CONSTRAINT gacha_pools_gacha_id_character_id_key;

  ALTER TABLE public.characters DROP COLUMN created_at;
  ALTER TABLE public.skills
    ALTER COLUMN mp_cost DROP DEFAULT,
    ALTER COLUMN power DROP DEFAULT,
    DROP COLUMN created_at;
  ALTER TABLE public.items DROP COLUMN created_at;
  ALTER TABLE public.enemies DROP COLUMN created_at;
  ALTER TABLE public.stages DROP COLUMN created_at;
  ALTER TABLE public.achievements DROP COLUMN created_at;
  ALTER TABLE public.gachas DROP COLUMN created_at;
  ALTER TABLE public.event_banners DROP COLUMN created_at;
END;
$legacy$;
