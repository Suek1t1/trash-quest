"use client";

import { skillNumbers } from "@/lib/admin/skills";
import type { SkillMaster } from "@/lib/use-game-data";
import { AdminNumberFields, adminInputClass } from "../components/admin-fields";

export function SkillForm({ skill }: { skill?: SkillMaster }) {
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      {!skill && (
        <label className="block font-medium">
          ID
          <input name="skill_id" required className={adminInputClass} data-dialog-focus />
        </label>
      )}
      <label className={`block font-medium ${skill ? "sm:col-span-2" : ""}`}>
        名前
        <input name="name" defaultValue={skill?.name} required className={adminInputClass} data-dialog-focus={skill ? "" : undefined} />
      </label>
      <AdminNumberFields fields={skillNumbers} record={skill} />
    </div>
  );
}
