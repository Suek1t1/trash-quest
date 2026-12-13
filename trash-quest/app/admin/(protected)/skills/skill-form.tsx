"use client";

import { useActionState } from "react";
import { createSkill, updateSkill } from "@/lib/admin/skill-actions";
import { skillNumbers } from "@/lib/admin/skills";
import type { SkillMaster } from "@/lib/use-game-data";
import { AdminFeedback, AdminNumberFields, adminInputClass, adminSaveClass } from "../components/admin-fields";

export function SkillForm({ skill }: { skill?: SkillMaster }) {
  const save = skill ? updateSkill.bind(null, skill.skill_id) : createSkill;
  const [state, action, pending] = useActionState(save, null);

  return (
    <form action={action} className="space-y-3">
      <fieldset disabled={pending} className="grid gap-3 text-sm sm:grid-cols-2">
        {!skill && (
          <label className="block font-medium">
            ID
            <input name="skill_id" required className={adminInputClass} />
          </label>
        )}
        <label className="block font-medium">
          名前
          <input name="name" defaultValue={skill?.name} required className={adminInputClass} />
        </label>
        <AdminNumberFields fields={skillNumbers} record={skill} />
      </fieldset>
      <button
        type="submit"
        disabled={pending}
        className={adminSaveClass}
      >
        {pending ? "保存中…" : skill ? "変更を保存" : "スキルを追加"}
      </button>
      <AdminFeedback state={state} />
    </form>
  );
}
