"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "./auth";
import { isMasterId, type AdminActionState } from "./fields";
import { readSkillFields } from "./skills";

export async function createSkill(_previous: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  const skillId = formData.get("skill_id");
  if (!isMasterId(skillId)) return { status: "error", message: "IDを入力してください。" };

  const input = readSkillFields(formData);
  if ("error" in input) return { status: "error", message: input.error };

  const { data, error } = await supabase
    .from("skills")
    .insert({ skill_id: skillId.trim(), ...input.values })
    .select("skill_id")
    .maybeSingle();

  if (error?.code === "23505") return { status: "error", message: "このIDはすでに登録されています。" };
  if (error || !data) return { status: "error", message: "スキルを追加できませんでした。" };

  revalidatePath("/admin/skills");
  return { status: "success", message: "スキルを追加しました。" };
}

export async function updateSkill(
  skillId: string,
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  if (!isMasterId(skillId)) return { status: "error", message: "対象のIDが無効です。" };

  const input = readSkillFields(formData);
  if ("error" in input) return { status: "error", message: input.error };

  const { data, error } = await supabase
    .from("skills")
    .update(input.values)
    .eq("skill_id", skillId)
    .select("skill_id")
    .maybeSingle();

  if (error) return { status: "error", message: "スキルを更新できませんでした。" };
  if (!data) return { status: "error", message: "対象のスキルがないか、更新権限がありません。" };

  revalidatePath("/admin/skills");
  return { status: "success", message: "スキルを更新しました。" };
}

export async function deleteSkill(skillId: string, _previous: AdminActionState): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  if (!isMasterId(skillId)) return { status: "error", message: "対象のIDが無効です。" };

  const { data, error } = await supabase
    .from("skills")
    .delete()
    .eq("skill_id", skillId)
    .select("skill_id")
    .maybeSingle();

  if (error?.code === "23503") {
    return { status: "error", message: "ほかのデータから参照されているスキルは削除できません。" };
  }
  if (error) return { status: "error", message: "スキルを削除できませんでした。" };
  if (!data) return { status: "error", message: "対象のスキルがないか、削除権限がありません。" };

  revalidatePath("/admin/skills");
  redirect("/admin/skills?deleted=1");
}
