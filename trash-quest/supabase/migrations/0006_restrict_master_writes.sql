-- Keep removing the legacy policies and granting the new access atomic.
DO $migration$
DECLARE
  master_name text;
  master_table regclass;
  columns text;
  unexpected_policy text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_roles
    WHERE rolname IN ('anon', 'authenticated')
      AND (rolsuper OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'An API role can bypass row-level security';
  END IF;

  FOREACH master_name IN ARRAY ARRAY[
    'achievements', 'character_skills', 'characters', 'enemies',
    'event_banners', 'gacha_pools', 'gachas', 'items', 'skills',
    'stage_battles', 'stages'
  ]
  LOOP
    master_table := format('public.%I', master_name)::regclass;
    EXECUTE format('LOCK TABLE %s IN ACCESS EXCLUSIVE MODE', master_table);

    SELECT polname INTO unexpected_policy
    FROM pg_catalog.pg_policy
    WHERE polrelid = master_table
      AND polname NOT IN ('allow_all_' || master_name, 'master_select_all', 'master_admin_modify')
    ORDER BY polname
    LIMIT 1;

    IF unexpected_policy IS NOT NULL THEN
      RAISE EXCEPTION 'Review policy % on % before switching master permissions', unexpected_policy, master_table;
    END IF;

    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO columns
    FROM pg_catalog.pg_attribute
    WHERE attrelid = master_table AND attnum > 0 AND NOT attisdropped;

    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', master_table);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %s', 'allow_all_' || master_name, master_table);
    EXECUTE format('DROP POLICY IF EXISTS master_select_all ON %s', master_table);
    EXECUTE format('DROP POLICY IF EXISTS master_admin_modify ON %s', master_table);

    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE %s FROM PUBLIC, anon, authenticated', master_table);
    EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE %s FROM PUBLIC, anon, authenticated', columns, master_table);
    EXECUTE format('GRANT SELECT ON TABLE %s TO anon, authenticated', master_table);
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON TABLE %s TO authenticated', master_table);

    IF has_table_privilege('anon', master_table, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
      OR has_any_column_privilege('anon', master_table, 'INSERT,UPDATE,REFERENCES')
      OR has_table_privilege('authenticated', master_table, 'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
      OR has_any_column_privilege('authenticated', master_table, 'REFERENCES')
      OR pg_has_role('anon', (SELECT relowner FROM pg_catalog.pg_class WHERE oid = master_table), 'MEMBER')
      OR pg_has_role('authenticated', (SELECT relowner FROM pg_catalog.pg_class WHERE oid = master_table), 'MEMBER')
    THEN
      RAISE EXCEPTION 'An API role retains unexpected privileges on %', master_table;
    END IF;

    EXECUTE format('CREATE POLICY master_select_all ON %s FOR SELECT TO anon, authenticated USING (true)', master_table);
    EXECUTE format(
      'CREATE POLICY master_admin_insert ON %s FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_admin()))',
      master_table
    );
    EXECUTE format(
      'CREATE POLICY master_admin_update ON %s FOR UPDATE TO authenticated
        USING ((SELECT private.is_admin())) WITH CHECK ((SELECT private.is_admin()))',
      master_table
    );
    EXECUTE format(
      'CREATE POLICY master_admin_delete ON %s FOR DELETE TO authenticated USING ((SELECT private.is_admin()))',
      master_table
    );
  END LOOP;
END;
$migration$;
