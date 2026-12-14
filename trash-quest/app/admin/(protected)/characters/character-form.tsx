"use client";

import { characterNumbers } from "@/lib/admin/characters";
import type { CharacterMaster, SkillMaster } from "@/lib/use-game-data";
import { AdminNumberFields, adminFocusClass, adminInputClass } from "../components/admin-fields";
import { GameImageFields } from "../components/game-image-fields";

export function CharacterForm({
  character,
  skills,
}: {
  character?: CharacterMaster;
  skills: Pick<SkillMaster, "skill_id" | "name">[];
}) {
  const selected = new Set(character?.skills);
  const known = new Set(skills.map((skill) => skill.skill_id));
  const choices = [...skills, ...[...selected].filter((id) => !known.has(id)).map((id) => ({ skill_id: id, name: id }))];

  return (
    <div className="space-y-4 text-sm">
      <GameImageFields folder="characters" imageUrl={character?.image_url}>
        {!character && (
          <label className="block font-medium">
            ID
            <input name="character_id" required className={adminInputClass} data-dialog-focus />
          </label>
        )}
        <label className="block font-medium">
          名前
          <input name="name" defaultValue={character?.name} required className={adminInputClass} data-dialog-focus={character ? "" : undefined} />
        </label>
      </GameImageFields>
      <div className="grid grid-cols-2 gap-3">
        <AdminNumberFields fields={characterNumbers} record={character} />
      </div>
      <fieldset className="min-w-0">
        <legend className="font-medium">習得スキル</legend>
        {choices.length === 0 ? (
          <p className="mt-1 text-slate-600">選択できるスキルはありません。</p>
        ) : (
          <div className="mt-1 grid gap-1 rounded-md border border-slate-300 p-2 sm:grid-cols-2">
            {choices.map((skill) => (
              <label key={skill.skill_id} className="flex cursor-pointer items-start gap-2 rounded p-1 hover:bg-slate-50">
                <input
                  type="checkbox"
                  name="skill_ids"
                  value={skill.skill_id}
                  defaultChecked={selected.has(skill.skill_id)}
                  className={`mt-1 size-4 shrink-0 ${adminFocusClass}`}
                />
                <span className="break-all">{skill.name} <span className="text-slate-600">({skill.skill_id})</span></span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}
