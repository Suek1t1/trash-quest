"use client";

import Image from "next/image";
import { createCharacter, deleteCharacter, updateCharacter } from "@/lib/admin/character-actions";
import { characterNumbers, readCharacterFields } from "@/lib/admin/characters";
import { adminEditSnapshot } from "@/lib/admin/edit-draft";
import { isMasterId } from "@/lib/admin/fields";
import { readGameImageInput } from "@/lib/admin/image-fields";
import { isGameImageUrl } from "@/lib/admin/images";
import type { CharacterMaster, SkillMaster } from "@/lib/use-game-data";
import { AdminMasterList } from "../components/admin-master-list";
import { CharacterForm } from "./character-form";

export function CharacterList({ characters, skills, error, deleted }: {
  characters: CharacterMaster[] | null;
  skills: Pick<SkillMaster, "skill_id" | "name">[] | null;
  error: boolean;
  deleted: boolean;
}) {
  const skillNames = new Map(skills?.map(({ skill_id, name }) => [skill_id, name]));
  return (
    <AdminMasterList
      section="characters"
      rows={characters}
      error={error}
      deleted={deleted}
      editDisabledReason={skills === null ? "スキル一覧を取得できないため、追加・編集できません。" : undefined}
      getId={(character) => character.character_id}
      create={createCharacter}
      update={updateCharacter}
      remove={deleteCharacter}
      renderFields={(character) => <CharacterForm character={character} skills={skills ?? []} />}
      editSnapshot={(form, character) => adminEditSnapshot(form, characterNumbers, character.image_url)}
      validateFields={(form, character) => {
        if (!character && !isMasterId(form.get("character_id"))) return "キャラクターIDを入力してください。";
        const fields = readCharacterFields(form);
        if ("error" in fields) return fields.error;
        const image = readGameImageInput(form, "characters", !!character);
        return "error" in image ? image.error : undefined;
      }}
      renderRows={(rows, actions) => (
        <ul aria-label="キャラクター一覧" className="grid gap-4 md:grid-cols-2">
          {rows.map((character) => (
            <li key={character.character_id} className="flex min-w-0 flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <div className="flex items-start gap-3">
                {isGameImageUrl(character.image_url) && (
                  <Image src={character.image_url} alt="" width={72} height={72} unoptimized className="h-[72px] w-[72px] shrink-0 object-contain" />
                )}
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold break-words text-slate-950">{character.name}</h2>
                  <p className="font-mono text-xs break-all text-slate-600">{character.character_id}</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-3 sm:grid-cols-4">
                {characterNumbers.map(({ name, label }) => (
                  <div key={name} className="min-w-0">
                    <dt className="text-xs text-slate-600">{label}</dt>
                    <dd className="font-semibold break-all tabular-nums">{character[name]}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <h3 className="text-xs font-medium text-slate-600">習得スキル</h3>
                <p className="mt-1 break-words">{character.skills.map((id) => skillNames.get(id) ?? id).join("、") || "なし"}</p>
              </div>
              <div className="mt-auto border-t border-slate-200 pt-3">{actions(character, true)}</div>
            </li>
          ))}
        </ul>
      )}
    />
  );
}
