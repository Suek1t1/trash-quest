import { requireAdmin } from "@/lib/admin/auth";
import { deleteSkill } from "@/lib/admin/skill-actions";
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
      <h1 className="text-2xl font-semibold">スキル管理</h1>
      {deleted === "1" && <p role="status" className="mt-3 text-sm text-green-800">スキルを削除しました。</p>}
      <details className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer font-medium">スキルを追加</summary>
        <div className="mt-4">
          <SkillForm />
        </div>
      </details>
      {error && <p role="alert" className="mt-4 text-red-700">スキル一覧を取得できませんでした。</p>}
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
                    <details>
                      <summary className="cursor-pointer whitespace-nowrap" aria-label={`${skill.name}を編集`}>
                        編集
                      </summary>
                      <div className="mt-3 min-w-52">
                        <SkillForm skill={skill} />
                      </div>
                    </details>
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
