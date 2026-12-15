ALTER TABLE public.skills
  ADD CONSTRAINT skills_id_not_blank CHECK (btrim(skill_id) <> ''),
  ADD CONSTRAINT skills_name_not_blank CHECK (btrim(name) <> ''),
  ADD CONSTRAINT skills_mp_cost_nonnegative CHECK (mp_cost >= 0),
  ADD CONSTRAINT skills_power_nonnegative CHECK (power >= 0),
  ADD CONSTRAINT skills_unlock_level_positive CHECK (unlock_level >= 1);
