import "server-only";

import { headers } from "next/headers";
import type { requireAdmin } from "./auth";
import { readGameImageInput, type GameAssetFolder } from "./image-fields";
import { gameAssetsBucket, isGameAssetUploadTarget, validateGameImageFile } from "./images";

type AdminClient = Awaited<ReturnType<typeof requireAdmin>>;

export function logGameImageFailure(
  folder: GameAssetFolder,
  operation: "upload" | "save" | "cleanup",
  error: unknown,
  responseStatus?: number,
) {
  const fields = (typeof error === "object" && error !== null ? error : {}) as {
    code?: unknown;
    name?: unknown;
    statusCode?: unknown;
    status?: unknown;
  };
  const code = typeof fields.code === "string" && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(fields.code)
    ? fields.code
    : undefined;
  const name = ["Error", "TypeError", "AbortError", "StorageApiError", "StorageUnknownError", "PostgrestError"]
    .find((known) => known === fields.name);
  const rawStatus = responseStatus ?? fields.statusCode ?? fields.status;
  const status = typeof rawStatus === "string" && /^\d{3}$/.test(rawStatus) ? Number(rawStatus) : rawStatus;

  // Supabase can include submitted values or URLs in messages and details.
  console.error("[admin/game-image] operation failed", {
    folder, operation, code, name,
    status: typeof status === "number" && (status === 0 || (Number.isInteger(status) && status >= 100 && status <= 599))
      ? status
      : undefined,
  });
}

export async function prepareGameImage(
  supabase: AdminClient,
  form: FormData,
  folder: GameAssetFolder,
  editing: boolean,
): Promise<{ imageUrl: string | null; uploadedPath?: string } | { error: string }> {
  const input = readGameImageInput(form, folder, editing);
  if ("error" in input) return input;
  if (input.mode === "keep") return { imageUrl: null };
  if (input.mode !== "upload") return { imageUrl: input.imageUrl };

  const { file } = input;
  const validation = await validateGameImageFile(file);
  if ("error" in validation) return validation;
  const { kind } = validation;
  const request = await headers();
  const hosts = [request.get("host"), request.get("x-forwarded-host")];
  if (!isGameAssetUploadTarget(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", hosts, process.env.NODE_ENV === "development")) {
    return { error: "ローカル画面からアップロードするには、Local Supabaseに接続してください。" };
  }

  const uploadedPath = `${folder}/${crypto.randomUUID()}.${kind.extension}`;
  try {
    const bucket = supabase.storage.from(gameAssetsBucket);
    const { data: { publicUrl } } = bucket.getPublicUrl(uploadedPath);
    const body = new Blob([file], { type: kind.mime });
    const { error } = await bucket.upload(uploadedPath, body, { contentType: kind.mime, upsert: false });
    if (!error) return { imageUrl: publicUrl, uploadedPath };
    logGameImageFailure(folder, "upload", error);
  } catch (error) {
    logGameImageFailure(folder, "upload", error);
  }
  return { error: "画像をアップロードできませんでした。" };
}

export function isRejectedMasterWrite(code: string) {
  return /^(?:22|23|42)[A-Z0-9]{3}$/.test(code) || code === "P0002";
}

export async function imageSaveFailure(
  supabase: AdminClient,
  folder: GameAssetFolder,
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
      logGameImageFailure(folder, "cleanup", error);
    } catch (error) {
      logGameImageFailure(folder, "cleanup", error);
    }
  }
  return { status: "error" as const, message: `${message} アップロードした画像が残っている可能性があります。` };
}
