"use client";

import { createSkill, deleteSkill, updateSkill } from "@/lib/admin/skill-actions";
import { adminEditSnapshot } from "@/lib/admin/edit-draft";
import { isMasterId } from "@/lib/admin/fields";
import { readSkillFields, skillNumbers } from "@/lib/admin/skills";
import type { SkillMaster } from "@/lib/use-game-data";
import { adminFocusClass } from "../components/admin-fields";
import { AdminMasterList } from "../components/admin-master-list";
import { SkillForm } from "./skill-form";

export function SkillList({ skills, error, deleted }: { skills: SkillMaster[] | null; error: boolean; deleted: boolean }) {
  return (
    <AdminMasterList
      section="skills"
      rows={skills}
      error={error}
      deleted={deleted}
      getId={(skill) => skill.skill_id}
      create={createSkill}
      update={updateSkill}
      remove={deleteSkill}
      renderFields={(skill) => <SkillForm skill={skill} />}
      editSnapshot={(form) => adminEditSnapshot(form, skillNumbers)}
      validateFields={(form, skill) => {
        if (!skill && !isMasterId(form.get("skill_id"))) return "スキルIDを入力してください。";
        const fields = readSkillFields(form);
        return "error" in fields ? fields.error : undefined;
      }}
      renderRows={(rows, actions) => (
        <div role="region" aria-label="スキル一覧のスクロール領域" tabIndex={0} className={`overflow-x-auto rounded-lg border border-slate-200 bg-white ${adminFocusClass}`}>
          <table aria-label="スキル一覧" className="w-full text-left text-sm">
            <thead className="bg-slate-100 whitespace-nowrap text-slate-700">
              <tr>
                <th scope="col" className="px-4 py-3">名前</th>
                <th scope="col" className="px-4 py-3">ID</th>
                <th scope="col" className="px-4 py-3">消費MP</th>
                <th scope="col" className="px-4 py-3">威力</th>
                <th scope="col" className="px-4 py-3">習得Lv</th>
                <th scope="col" className="px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((skill) => (
                <tr key={skill.skill_id}>
                  <th scope="row" className="max-w-56 px-4 py-3 font-semibold break-words">{skill.name}</th>
                  <td className="max-w-52 px-4 py-3 font-mono text-xs break-all text-slate-600">{skill.skill_id}</td>
                  <td className="px-4 py-3 tabular-nums">{skill.mp_cost}</td>
                  <td className="px-4 py-3 tabular-nums">{skill.power}</td>
                  <td className="px-4 py-3 tabular-nums">{skill.unlock_level}</td>
                  <td className="px-4 py-3">{actions(skill)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    />
  );
}
