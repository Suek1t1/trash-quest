import "server-only";

import { headers } from "next/headers";
import type { requireAdmin } from "./auth";
import {
  acceptsGameImageSize, detectGameImage, gameAssetsBucket, isGameAssetUploadTarget, isGameImageUrl,
} from "./images";

type AdminClient = Awaited<ReturnType<typeof requireAdmin>>;

export async function prepareGameImage(
  supabase: AdminClient,
  form: FormData,
  folder: "characters" | "items",
  required: boolean,
): Promise<{ imageUrl: string; uploadedPath?: string } | { error: string }> {
  const file = form.get("image_file");
  if (file instanceof File && (file.name || file.size)) {
    if (!acceptsGameImageSize(file.size)) return { error: "画像は空でない4 MiB以下のファイルを選んでください。" };

    const kind = detectGameImage(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!kind) return { error: "GIF・PNG・JPEG・WebPの画像を選んでください。" };

    const request = await headers();
    const hosts = [request.get("host"), request.get("x-forwarded-host")];
    if (!isGameAssetUploadTarget(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", hosts, process.env.NODE_ENV === "development")) {
      return { error: "ローカル画面からアップロードするには、Local Supabaseに接続してください。" };
    }

    const uploadedPath = `${folder}/${crypto.randomUUID()}.${kind.extension}`;
    const bucket = supabase.storage.from(gameAssetsBucket);
    const body = new Blob([file], { type: kind.mime });
    const { error } = await bucket.upload(uploadedPath, body, { contentType: kind.mime, upsert: false });
    if (error) return { error: "画像をアップロードできませんでした。" };
    return { imageUrl: bucket.getPublicUrl(uploadedPath).data.publicUrl, uploadedPath };
  }

  const input = form.get("image_url");
  const imageUrl = typeof input === "string" ? input.trim() : "";
  if (!imageUrl && !required) return { imageUrl: "" };
  if (!isGameImageUrl(imageUrl)) return { error: "画像ファイル、または有効な画像URLを指定してください。" };
  return { imageUrl };
}

export function isRejectedMasterWrite(code: string) {
  return /^(?:22|23|42)[A-Z0-9]{3}$/.test(code) || code === "P0002";
}

export async function imageSaveFailure(
  supabase: AdminClient,
  uploadedPath: string | undefined,
  message: string,
  rejected: boolean,
) {
  if (!uploadedPath) return { status: "error" as const, message };

  // A lost response might have committed the new URL, so only clean up a confirmed rejection.
  if (rejected) {
    try {
      const { data, error } = await supabase.storage.from(gameAssetsBucket).remove([uploadedPath]);
      if (!error && data.length > 0) return { status: "error" as const, message };
    } catch {
      // Keep the original write error visible if compensation is unavailable.
    }
  }
  return { status: "error" as const, message: `${message} アップロードした画像が残っている可能性があります。` };
}
