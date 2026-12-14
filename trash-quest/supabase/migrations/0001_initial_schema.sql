-- ==========================================
-- 1. マスタテーブル群（11テーブル）
-- ==========================================

CREATE TABLE IF NOT EXISTS public.characters (
  character_id text PRIMARY KEY,
  name text NOT NULL,
  image_url text NOT NULL,
  base_max_hp integer NOT NULL DEFAULT 100,
  base_max_mp integer NOT NULL DEFAULT 30,
  base_attack integer NOT NULL DEFAULT 18,
  base_defense integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skills (
  skill_id text PRIMARY KEY,
  name text NOT NULL,
  mp_cost integer NOT NULL DEFAULT 0,
  power integer NOT NULL DEFAULT 0,
  unlock_level integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.character_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id text NOT NULL REFERENCES public.characters(character_id) ON DELETE CASCADE,
  skill_id text NOT NULL REFERENCES public.skills(skill_id) ON DELETE CASCADE,
  UNIQUE (character_id, skill_id)
);

CREATE TABLE IF NOT EXISTS public.items (
  item_id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price integer NOT NULL DEFAULT 0,
  image_url text NOT NULL DEFAULT '/img/potion-small.png',
  heal_hp integer NOT NULL DEFAULT 0,
  heal_mp integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enemies (
  enemy_id text PRIMARY KEY,
  name text NOT NULL,
  image_url text NOT NULL,
  base_max_hp integer NOT NULL DEFAULT 50,
  base_attack integer NOT NULL DEFAULT 10,
  base_defense integer NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stages (
  stage_id text PRIMARY KEY,
  chapter integer NOT NULL DEFAULT 1,
  stage_number integer NOT NULL DEFAULT 1,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stage_battles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id text NOT NULL REFERENCES public.stages(stage_id) ON DELETE CASCADE,
  battle_order integer NOT NULL DEFAULT 1,
  enemy_id text NOT NULL REFERENCES public.enemies(enemy_id) ON DELETE RESTRICT,
  enemy_level integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS public.achievements (
  achievement_id text PRIMARY KEY,
  category text NOT NULL,
  title text NOT NULL,
  target integer NOT NULL DEFAULT 1,
  reward_gold integer NOT NULL DEFAULT 0,
  reward_materials integer NOT NULL DEFAULT 0,
  reward_player_exp integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gachas (
  gacha_id text PRIMARY KEY,
  name text NOT NULL,
  single_cost integer NOT NULL DEFAULT 100,
  multi_cost integer NOT NULL DEFAULT 1000,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  image_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gacha_pools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gacha_id text NOT NULL REFERENCES public.gachas(gacha_id) ON DELETE CASCADE,
  character_id text NOT NULL REFERENCES public.characters(character_id) ON DELETE CASCADE,
  weight integer NOT NULL DEFAULT 1,
  UNIQUE (gacha_id, character_id)
);

CREATE TABLE IF NOT EXISTS public.event_banners (
  banner_id text PRIMARY KEY,
  title text NOT NULL,
  image_url text NOT NULL,
  href text NOT NULL DEFAULT '/gacha',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ==========================================
-- 2. プレイヤーデータテーブル群（6テーブル）
-- ==========================================

CREATE TABLE IF NOT EXISTS public.players (
  player_id text PRIMARY KEY,
  player_name text NOT NULL DEFAULT '冒険者',
  favorite_player_character_id text,
  player_level integer NOT NULL DEFAULT 1 CHECK (player_level >= 1),
  player_exp integer NOT NULL DEFAULT 0 CHECK (player_exp >= 0),
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.player_wallets (
  player_id text PRIMARY KEY REFERENCES public.players(player_id) ON DELETE CASCADE,
  gold integer NOT NULL DEFAULT 500 CHECK (gold >= 0),
  enhance_materials integer NOT NULL DEFAULT 5 CHECK (enhance_materials >= 0)
);

CREATE TABLE IF NOT EXISTS public.player_stats (
  player_id text PRIMARY KEY REFERENCES public.players(player_id) ON DELETE CASCADE,
  highest_floor integer NOT NULL DEFAULT 1 CHECK (highest_floor >= 1),
  total_cleanups integer NOT NULL DEFAULT 0 CHECK (total_cleanups >= 0),
  total_trash_collected integer NOT NULL DEFAULT 0 CHECK (total_trash_collected >= 0),
  total_gacha_pulls integer NOT NULL DEFAULT 0 CHECK (total_gacha_pulls >= 0),
  total_enhancements integer NOT NULL DEFAULT 0 CHECK (total_enhancements >= 0)
);

CREATE TABLE IF NOT EXISTS public.player_characters (
  id text PRIMARY KEY,
  player_id text NOT NULL REFERENCES public.players(player_id) ON DELETE CASCADE,
  character_id text NOT NULL REFERENCES public.characters(character_id) ON DELETE RESTRICT,
  count integer NOT NULL DEFAULT 1 CHECK (count >= 1),
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  exp integer NOT NULL DEFAULT 0 CHECK (exp >= 0),
  party_slot integer,
  UNIQUE (player_id, character_id)
);

CREATE TABLE IF NOT EXISTS public.player_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id text NOT NULL REFERENCES public.players(player_id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES public.items(item_id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  UNIQUE (player_id, item_id)
);

CREATE TABLE IF NOT EXISTS public.player_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id text NOT NULL REFERENCES public.players(player_id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.achievements(achievement_id) ON DELETE RESTRICT,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, achievement_id)
);