"use client";

import { useActionState } from "react";
import { createCharacter, updateCharacter } from "@/lib/admin/character-actions";
import { characterNumbers } from "@/lib/admin/characters";
import type { CharacterMaster, SkillMaster } from "@/lib/use-game-data";
import { AdminFeedback, AdminNumberFields, adminInputClass, adminSaveClass } from "../components/admin-fields";
import { GameImageFields } from "../components/game-image-fields";

export function CharacterForm({
  character,
  skills,
}: {
  character?: CharacterMaster;
  skills: Pick<SkillMaster, "skill_id" | "name">[];
}) {
  const save = character ? updateCharacter.bind(null, character.character_id) : createCharacter;
  const [state, action, pending] = useActionState(save, null);
  const selected = new Set(character?.skills);
  const known = new Set(skills.map((skill) => skill.skill_id));
  const choices = [...skills, ...[...selected].filter((id) => !known.has(id)).map((id) => ({ skill_id: id, name: id }))];

  return (
    <form action={action} className="space-y-3">
      <fieldset disabled={pending} className="grid gap-3 text-sm sm:grid-cols-2">
        {!character && (
          <label className="block font-medium">
            ID
            <input name="character_id" required className={adminInputClass} />
          </label>
        )}
        <label className="block font-medium">
          名前
          <input name="name" defaultValue={character?.name} required className={adminInputClass} />
        </label>
        <AdminNumberFields fields={characterNumbers} record={character} />
        <GameImageFields imageUrl={character?.image_url} />
        <fieldset className="sm:col-span-2">
          <legend className="font-medium">紐付けるスキル</legend>
          {choices.length === 0 ? (
            <p className="mt-1 text-slate-600">選択できるスキルはありません。</p>
          ) : (
            <div className="mt-1 grid max-h-52 gap-2 overflow-y-auto rounded-md border border-slate-300 p-2 sm:grid-cols-2">
              {choices.map((skill) => (
                <label key={skill.skill_id} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    name="skill_ids"
                    value={skill.skill_id}
                    defaultChecked={selected.has(skill.skill_id)}
                    className="mt-1"
                  />
                  <span className="break-all">{skill.name} <span className="text-slate-600">({skill.skill_id})</span></span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </fieldset>
      <button type="submit" disabled={pending} className={adminSaveClass}>
        {pending ? "保存中…" : character ? "変更を保存" : "キャラクターを追加"}
      </button>
      <AdminFeedback state={state} />
    </form>
  );
}
