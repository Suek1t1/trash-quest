WITH expected (name) AS (
  VALUES ('achievements'), ('character_skills'), ('characters'), ('enemies'),
    ('event_banners'), ('gacha_pools'), ('gachas'), ('items'), ('skills'),
    ('stage_battles'), ('stages')
), master AS (
  SELECT e.name, c.oid, c.relrowsecurity
  FROM expected e
  LEFT JOIN pg_catalog.pg_class c ON c.oid = to_regclass(format('public.%I', e.name))
), policies AS (
  SELECT tablename, policyname, cmd, roles, permissive, qual, with_check,
    COALESCE(qual ~* '^\([[:space:]]*SELECT[[:space:]]+private\.is_admin\(\)([[:space:]]+AS[[:space:]]+is_admin)?[[:space:]]*\)$', false) AS admin_using,
    COALESCE(with_check ~* '^\([[:space:]]*SELECT[[:space:]]+private\.is_admin\(\)([[:space:]]+AS[[:space:]]+is_admin)?[[:space:]]*\)$', false) AS admin_check
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
), policy_checks AS (
  SELECT tablename, array_agg(policyname ORDER BY policyname) AS names,
    count(*) = 4 AND bool_and(permissive = 'PERMISSIVE' AND COALESCE(
      CASE policyname
        WHEN 'master_select_all' THEN
          cmd = 'SELECT' AND cardinality(roles) = 2 AND roles @> ARRAY['anon', 'authenticated']::name[]
            AND qual = 'true' AND with_check IS NULL
        WHEN 'master_admin_insert' THEN
          cmd = 'INSERT' AND roles = ARRAY['authenticated']::name[] AND qual IS NULL AND admin_check
        WHEN 'master_admin_update' THEN
          cmd = 'UPDATE' AND roles = ARRAY['authenticated']::name[] AND admin_using AND admin_check
        WHEN 'master_admin_delete' THEN
          cmd = 'DELETE' AND roles = ARRAY['authenticated']::name[] AND admin_using AND with_check IS NULL
        ELSE false
      END, false
    )) AS correct
  FROM policies
  GROUP BY tablename
), checks AS (
  SELECT m.name, COALESCE(m.relrowsecurity, false) AS rls_enabled,
    COALESCE(
      has_table_privilege('anon', m.oid, 'SELECT')
      AND NOT has_table_privilege('anon', m.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
      AND NOT has_any_column_privilege('anon', m.oid, 'INSERT, UPDATE, REFERENCES')
      AND has_table_privilege('authenticated', m.oid, 'SELECT')
      AND has_table_privilege('authenticated', m.oid, 'INSERT')
      AND has_table_privilege('authenticated', m.oid, 'UPDATE')
      AND has_table_privilege('authenticated', m.oid, 'DELETE')
      AND NOT has_table_privilege('authenticated', m.oid, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
      AND NOT has_any_column_privilege('authenticated', m.oid, 'REFERENCES'),
      false
    ) AS grants_ok,
    COALESCE(p.correct, false) AS policies_ok, p.names AS policies
  FROM master m
  LEFT JOIN policy_checks p ON p.tablename = m.name
)
SELECT *, rls_enabled AND grants_ok AND policies_ok AS passed
FROM checks
ORDER BY name;
