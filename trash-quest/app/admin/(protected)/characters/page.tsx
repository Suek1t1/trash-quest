import { requireAdmin } from "@/lib/admin/auth";
import type { CharacterMaster } from "@/lib/use-game-data";
import { CharacterList } from "./character-list";

type CharacterWithLinks = Omit<CharacterMaster, "skills"> & { character_skills: { skill_id: string }[] };

export default async function AdminCharactersPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string | string[] }>;
}) {
  const supabase = await requireAdmin();
  const { deleted } = await searchParams;
  const [characters, skills] = await Promise.all([
    supabase.from("characters")
      .select("character_id, name, image_url, base_max_hp, base_max_mp, base_attack, base_defense, character_skills(skill_id)")
      .order("character_id"),
    supabase.from("skills").select("skill_id, name").order("skill_id"),
  ]);
  const skillOptions: { skill_id: string; name: string }[] | null = skills.data;
  const rows: CharacterWithLinks[] | null = characters.data;

  return (
    <CharacterList
      characters={rows?.map(({ character_skills, ...row }) => ({
        ...row,
        skills: character_skills.map(({ skill_id }) => skill_id).sort(),
      })) ?? null}
      skills={skillOptions}
      error={!!characters.error}
      deleted={deleted === "1"}
    />
  );
}
