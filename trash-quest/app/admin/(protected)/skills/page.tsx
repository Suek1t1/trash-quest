import { requireAdmin } from "@/lib/admin/auth";
import { deleteSkill } from "@/lib/admin/skill-actions";
import { AdminDisclosure, AdminFeedback } from "../components/admin-fields";
import { AdminPageHeader } from "../components/admin-page-header";
import { DeleteMasterForm } from "../components/delete-master-form";
import { SkillForm } from "./skill-form";

export default async function AdminSkillsPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string | string[] }>;
}) {
  const supabase = await requireAdmin();
  const { deleted } = await searchParams;
  const { data: skills, error } = await supabase
    .from("skills")
    .select("skill_id, name, mp_cost, power, unlock_level")
    .order("skill_id");

  return (
    <>
      <AdminPageHeader section="skills" />
      <div className="space-y-3">
        {deleted === "1" && <AdminFeedback state={{ status: "success", message: "スキルを削除しました。" }} />}
        <AdminDisclosure label="スキルを追加" primary>
          <SkillForm />
        </AdminDisclosure>
        {error && <AdminFeedback state={{ status: "error", message: "スキル一覧を取得できませんでした。" }} />}
      </div>
      {skills?.length === 0 && <p className="mt-4">スキルはまだ登録されていません。</p>}
      {skills && skills.length > 0 && (
        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table aria-label="スキル一覧" className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th scope="col" className="px-4 py-3">ID</th>
                <th scope="col" className="px-4 py-3">名前</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3">消費MP</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3">威力</th>
                <th scope="col" className="whitespace-nowrap px-4 py-3">習得レベル</th>
                <th scope="col" className="px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {skills.map((skill) => (
                <tr key={skill.skill_id}>
                  <td className="px-4 py-3 font-mono">{skill.skill_id}</td>
                  <th scope="row" className="px-4 py-3 font-medium">{skill.name}</th>
                  <td className="px-4 py-3 tabular-nums">{skill.mp_cost}</td>
                  <td className="px-4 py-3 tabular-nums">{skill.power}</td>
                  <td className="px-4 py-3 tabular-nums">{skill.unlock_level}</td>
                  <td className="space-y-2 px-4 py-3">
                    <AdminDisclosure label="編集" subject={skill.name}>
                      <SkillForm skill={skill} />
                    </AdminDisclosure>
                    <DeleteMasterForm remove={deleteSkill.bind(null, skill.skill_id)} name={skill.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
