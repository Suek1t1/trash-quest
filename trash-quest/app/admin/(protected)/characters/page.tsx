import Image from "next/image";
import { requireAdmin } from "@/lib/admin/auth";
import { deleteCharacter } from "@/lib/admin/character-actions";
import { characterNumbers } from "@/lib/admin/characters";
import { isGameImageUrl } from "@/lib/admin/images";
import type { CharacterMaster } from "@/lib/use-game-data";
import { AdminFeedback } from "../components/admin-fields";
import { DeleteMasterForm } from "../components/delete-master-form";
import { CharacterForm } from "./character-form";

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
  const skillNames = new Map(skillOptions?.map(({ skill_id, name }) => [skill_id, name]));
  const rows: CharacterWithLinks[] | null = characters.data;

  return (
    <>
      <h1 className="text-2xl font-semibold">キャラクター管理</h1>
      {deleted === "1" && <AdminFeedback state={{ status: "success", message: "キャラクターを削除しました。" }} />}
      {skillOptions ? (
        <details className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer font-medium">キャラクターを追加</summary>
          <div className="mt-4"><CharacterForm skills={skillOptions} /></div>
        </details>
      ) : (
        <p role="alert" className="mt-4 text-red-700">スキル一覧を取得できないため、追加・編集できません。</p>
      )}
      {characters.error && <p role="alert" className="mt-4 text-red-700">キャラクター一覧を取得できませんでした。</p>}
      {rows?.length === 0 && <p className="mt-4">キャラクターはまだ登録されていません。</p>}
      {!!rows?.length && (
        <ul aria-label="キャラクター一覧" className="mt-5 grid items-start gap-3 lg:grid-cols-2">
          {rows.map(({ character_skills, ...row }) => {
            const character = { ...row, skills: character_skills.map(({ skill_id }) => skill_id).sort() };
            return (
              <li key={character.character_id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm">
                <div className="flex items-start gap-3">
                  {isGameImageUrl(character.image_url) && (
                    <Image src={character.image_url} alt="" width={72} height={72} unoptimized className="h-[72px] w-[72px] shrink-0 object-contain" />
                  )}
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold">{character.name}</h2>
                    <p className="break-all font-mono text-xs text-slate-600">{character.character_id}</p>
                  </div>
                </div>
                <dl className="grid grid-cols-4 gap-2">
                  {characterNumbers.map(({ name, label }) => (
                    <div key={name}><dt>{label}</dt><dd className="tabular-nums">{character[name]}</dd></div>
                  ))}
                </dl>
                <p className="break-words">スキル {character.skills.map((id) => skillNames.get(id) ?? id).join("、") || "なし"}</p>
                {skillOptions && (
                  <details>
                    <summary className="cursor-pointer" aria-label={`${character.name}を編集`}>編集</summary>
                    <div className="mt-3"><CharacterForm character={character} skills={skillOptions} /></div>
                  </details>
                )}
                <DeleteMasterForm remove={deleteCharacter.bind(null, character.character_id)} name={character.name} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
