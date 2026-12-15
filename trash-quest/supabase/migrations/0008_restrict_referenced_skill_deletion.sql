ALTER TABLE public.character_skills
  DROP CONSTRAINT character_skills_skill_id_fkey,
  ADD CONSTRAINT character_skills_skill_id_fkey
    FOREIGN KEY (skill_id) REFERENCES public.skills(skill_id) ON DELETE RESTRICT;
