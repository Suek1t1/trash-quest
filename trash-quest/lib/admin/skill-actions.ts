"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "./auth";
import { isSkillId, readSkillFields, type SkillActionState } from "./skills";

export async function createSkill(_previous: SkillActionState, formData: FormData): Promise<SkillActionState> {
  const supabase = await requireAdmin();
  const skillId = formData.get("skill_id");
  if (!isSkillId(skillId)) return { status: "error", message: "IDを入力してください。" };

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
  _previous: SkillActionState,
  formData: FormData,
): Promise<SkillActionState> {
  const supabase = await requireAdmin();
  if (!isSkillId(skillId)) return { status: "error", message: "対象のIDが無効です。" };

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
