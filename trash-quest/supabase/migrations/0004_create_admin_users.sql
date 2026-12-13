CREATE SCHEMA private;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE private.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.admin_users FROM PUBLIC, anon, authenticated, service_role;
