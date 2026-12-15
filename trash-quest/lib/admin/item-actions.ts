"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "./auth";
import { isMasterId, type AdminActionState } from "./fields";
import { imageSaveFailure, isRejectedMasterWrite, logGameImageFailure, prepareGameImage } from "./game-image-upload";
import { readItemFields } from "./items";

const path = "/admin/items";

async function saveItem(existingId: string | null, form: FormData): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  const id = existingId ?? form.get("item_id");
  if (!isMasterId(id)) return { status: "error", message: "アイテムIDを入力してください。" };
  const input = readItemFields(form);
  if ("error" in input) return { status: "error", message: input.error };
  const image = await prepareGameImage(supabase, form, "items", existingId !== null);
  if ("error" in image) return { status: "error", message: image.error };

  const values = image.imageUrl === null ? input.values : { ...input.values, image_url: image.imageUrl };
  const saveError = "アイテムを保存できませんでした。";
  try {
    const query = existingId === null
      ? supabase.from("items").insert({ item_id: id.trim(), ...values })
      : supabase.from("items").update(values).eq("item_id", existingId);
    const { data, error, status } = await query.select("item_id").maybeSingle();

    if (error || !data) {
      let message = saveError;
      if (error?.code === "23505") message = "このアイテムIDはすでに登録されています。";
      else if (error?.code === "42501") message = "アイテムを保存する権限がありません。";
      else if (!error && existingId !== null) message = "対象のアイテムがないか、更新権限がありません。";
      else logGameImageFailure("items", "save", error, status);
      return imageSaveFailure(
        supabase, "items", image.uploadedPath, message,
        error ? isRejectedMasterWrite(error.code) : existingId !== null,
      );
    }
  } catch (error) {
    logGameImageFailure("items", "save", error);
    return imageSaveFailure(supabase, "items", image.uploadedPath, saveError, false);
  }

  revalidatePath(path);
  return { status: "success", message: existingId === null ? "アイテムを追加しました。" : "アイテムを更新しました。" };
}

export async function createItem(_previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  return saveItem(null, form);
}

export async function updateItem(id: string, _previous: AdminActionState, form: FormData): Promise<AdminActionState> {
  return saveItem(id, form);
}

export async function deleteItem(id: string, _previous: AdminActionState): Promise<AdminActionState> {
  const supabase = await requireAdmin();
  if (!isMasterId(id)) return { status: "error", message: "対象のIDが無効です。" };

  const { data, error } = await supabase.from("items").delete().eq("item_id", id).select("item_id").maybeSingle();
  if (error?.code === "23503") return { status: "error", message: "プレイヤーの所持品などから参照されているアイテムは削除できません。" };
  if (error) return { status: "error", message: "アイテムを削除できませんでした。" };
  if (!data) return { status: "error", message: "対象のアイテムがないか、削除権限がありません。" };

  revalidatePath(path);
  redirect(`${path}?deleted=1`);
}
