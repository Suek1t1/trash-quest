"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "./auth";
import { readCharacterFields } from "./characters";
import { isMasterId, type AdminActionState } from "./fields";
import { imageSaveFailure, isRejectedMasterWrite, logGameImageFailure, prepareGameImage } from "./game-image-upload";

const path = "/admin/characters";

async function saveCharacter(existingId: string | null, form: FormData): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  const id = existingId ?? form.get("character_id");
  if (!isMasterId(id)) return { status: "error", message: "キャラクターIDを入力してください。" };
  const input = readCharacterFields(form);
  if ("error" in input) return { status: "error", message: input.error };
  const image = await prepareGameImage(supabase, form, "characters", existingId !== null);
  if ("error" in image) return { status: "error", message: image.error };

  const { values } = input;
  const characterId = existingId ?? id.trim();
  const saveError = "キャラクターを保存できませんでした。";
  try {
    const { data, error, status } = await supabase.rpc("admin_save_character", {
      p_create: existingId === null,
      p_character_id: characterId,
      p_name: values.name,
      p_image_url: image.imageUrl,
      p_base_max_hp: values.base_max_hp,
      p_base_max_mp: values.base_max_mp,
      p_base_attack: values.base_attack,
      p_base_defense: values.base_defense,
      p_skill_ids: values.skills,
    });

    if (error || data !== characterId) {
      let message = saveError;
      if (error?.code === "23505") message = "このキャラクターIDはすでに登録されています。";
      else if (error?.code === "23503") message = "選択したスキルが見つかりません。一覧を再読み込みしてください。";
      else if (error?.code === "P0002") message = "対象のキャラクターが見つかりません。";
      else if (error?.code === "42501") message = "キャラクターを保存する権限がありません。";
      else if (error?.code === "22023" && image.imageUrl === null) message = "現在の画像が未指定です。画像ファイルまたは画像URLを選んでください。";
      else logGameImageFailure("characters", "save", error, status);
      return imageSaveFailure(supabase, "characters", image.uploadedPath, message, !!error && isRejectedMasterWrite(error.code));
    }
  } catch (error) {
    logGameImageFailure("characters", "save", error);
    return imageSaveFailure(supabase, "characters", image.uploadedPath, saveError, false);
  }

  revalidatePath(path);
  return { status: "success", message: existingId === null ? "キャラクターを追加しました。" : "キャラクターを更新しました。" };
}

export async function createCharacter(_previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  return saveCharacter(null, form);
}

export async function updateCharacter(id: string, _previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  return saveCharacter(id, form);
}

export async function deleteCharacter(id: string, _previous: AdminActionState): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  if (!isMasterId(id)) return { status: "error", message: "対象のIDが無効です。" };

  const { data, error } = await supabase.from("characters").delete().eq("character_id", id).select("character_id").maybeSingle();
  if (error?.code === "23503") {
    return { status: "error", message: "所持キャラクターやガチャなどから参照されているため削除できません。" };
  }
  if (error) return { status: "error", message: "キャラクターを削除できませんでした。" };
  if (!data) return { status: "error", message: "対象のキャラクターがないか、削除権限がありません。" };

  revalidatePath(path);
  redirect(`${path}?deleted=1`);
}
