"use client";

import { useActionState } from "react";
import { createSkill, updateSkill } from "@/lib/admin/skill-actions";
import { skillIntegerMax } from "@/lib/admin/skills";
import type { SkillMaster } from "@/lib/use-game-data";

const inputClass = "mt-1 block w-full rounded-md border border-slate-400 bg-white px-3 py-2";
const numberFields = [
  { name: "mp_cost", label: "消費MP", min: 0 },
  { name: "power", label: "威力", min: 0 },
  { name: "unlock_level", label: "習得レベル", min: 1 },
] as const;

export function SkillForm({ skill }: { skill?: SkillMaster }) {
  const save = skill ? updateSkill.bind(null, skill.skill_id) : createSkill;
  const [state, action, pending] = useActionState(save, null);

  return (
    <form action={action} className="space-y-3">
      <fieldset disabled={pending} className="grid gap-3 text-sm sm:grid-cols-2">
        {!skill && (
          <label className="block font-medium">
            ID
            <input name="skill_id" required className={inputClass} />
          </label>
        )}
        <label className="block font-medium">
          名前
          <input name="name" defaultValue={skill?.name} required className={inputClass} />
        </label>
        {numberFields.map(({ name, label, min }) => (
          <label key={name} className="block font-medium">
            {label}
            <input
              type="number"
              name={name}
              min={min}
              max={skillIntegerMax}
              step={1}
              defaultValue={skill?.[name] ?? min}
              required
              className={inputClass}
            />
          </label>
        ))}
      </fieldset>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "保存中…" : skill ? "変更を保存" : "スキルを追加"}
      </button>
      {state && (
        <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "text-sm text-red-700" : "text-sm text-green-800"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
