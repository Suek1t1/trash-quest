-- 管理者判定ヘルパー関数
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.players
    WHERE player_id = auth.uid()::text
      AND is_admin = true
  );
$$;

-- 本人データ判定ヘルパー関数（認証済みユーザーは本人IDのみ、未認証時は guest- プレフィックスのみ許可）
CREATE OR REPLACE FUNCTION public.can_access_player(target_player_id text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    (auth.uid() IS NOT NULL AND auth.uid()::text = target_player_id)
    OR
    (auth.uid() IS NULL AND target_player_id LIKE 'guest-%');
$$;

-- ==========================================
-- 1. マスタテーブルの RLS（読み取り全員可・書き込み管理者のみ）
-- ==========================================
DO $$
DECLARE
  tbl text;
  master_tables text[] := ARRAY[
    'characters',
    'skills',
    'character_skills',
    'items',
    'enemies',
    'stages',
    'stage_battles',
    'achievements',
    'gachas',
    'gacha_pools',
    'event_banners'
  ];
BEGIN
  FOREACH tbl IN ARRAY master_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "master_select_all" ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY "master_select_all" ON public.%I FOR SELECT USING (true);',
      tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "master_admin_modify" ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY "master_admin_modify" ON public.%I FOR ALL USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());',
      tbl
    );
  END LOOP;
END $$;

-- ==========================================
-- 2. プレイヤーテーブルの RLS（本人のみ読み書き可）
-- ==========================================
DO $$
DECLARE
  tbl text;
  player_tables text[] := ARRAY[
    'players',
    'player_wallets',
    'player_stats',
    'player_characters',
    'player_inventory',
    'player_achievements'
  ];
BEGIN
  FOREACH tbl IN ARRAY player_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "player_owner_all" ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY "player_owner_all" ON public.%I FOR ALL USING (public.can_access_player(player_id)) WITH CHECK (public.can_access_player(player_id));',
      tbl
    );
  END LOOP;
END $$;