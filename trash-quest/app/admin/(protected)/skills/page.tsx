import { requireAdmin } from "@/lib/admin/auth";
import { SkillList } from "./skill-list";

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

  return <SkillList skills={skills} error={!!error} deleted={deleted === "1"} />;
}
