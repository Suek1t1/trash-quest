"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gameImageModes, type GameAssetFolder, type GameImageMode } from "@/lib/admin/image-fields";
import { gameImageMimes, isGameImageUrl, validateGameImageFile } from "@/lib/admin/images";
import { defaultItemImageUrl, getItemImageUrl } from "@/lib/item-image";
import { useAdminFormRefresh } from "./admin-dialog";
import { AdminButton, AdminFeedback, adminFocusClass, adminInputClass } from "./admin-fields";

const modeLabels: Record<GameImageMode, string> = {
  keep: "現在の画像を維持する",
  default: "デフォルト画像を使用する",
  upload: "画像ファイルをアップロードする",
  url: "画像URLを指定する",
};

export function GameImageFields({ folder, imageUrl, children }: {
  folder: GameAssetFolder;
  imageUrl?: string;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const modes = gameImageModes(folder, imageUrl !== undefined);
  const [mode, setMode] = useState(modes[0]);
  const [draftUrl, setDraftUrl] = useState("");
  const [filePreview, setFilePreview] = useState<string>();
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const refresh = useAdminFormRefresh();

  useLayoutEffect(() => {
    const field = input.current;
    if (mode !== "upload" || !field?.form) return;
    const form = field.form;

    // FormData would serialize an unselected input as a named, empty File.
    function omitUnselectedFile(event: FormDataEvent) {
      if (!field?.files?.length) event.formData.delete("image_file");
    }

    form.addEventListener("formdata", omitUnselectedFile);
    return () => form.removeEventListener("formdata", omitUnselectedFile);
  }, [mode]);

  useLayoutEffect(() => {
    refresh?.();
  }, [checking, draftUrl, error, filePreview, mode, refresh]);

  useEffect(() => {
    if (filePreview) return () => URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const currentUrl = folder === "items" ? getItemImageUrl(imageUrl ?? "") : (imageUrl ?? "");
  const url = mode === "keep" ? currentUrl : mode === "default" ? defaultItemImageUrl : draftUrl.trim();
  const preview = mode === "upload" ? filePreview : isGameImageUrl(url) ? url : undefined;

  function chooseMode(next: GameImageMode) {
    setMode(next);
    setDraftUrl("");
    setFilePreview(undefined);
    setError("");
    setChecking(false);
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div className="grid h-24 w-32 place-items-center rounded-md border border-slate-200 bg-slate-50">
          {preview ? (
            <Image src={preview} alt="画像のプレビュー" width={128} height={96} unoptimized className="h-24 w-32 rounded-md object-contain" />
          ) : <span className="text-xs text-slate-600">画像未指定</span>}
        </div>
        <div className="min-w-0 space-y-3">{children}</div>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">画像の設定方法</legend>
        {modes.map((choice) => (
          <label key={choice} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="image_mode"
              value={choice}
              checked={mode === choice}
              onChange={() => chooseMode(choice)}
              className={`size-4 shrink-0 ${adminFocusClass}`}
            />
            {modeLabels[choice]}
          </label>
        ))}
      </fieldset>
      {mode === "url" && (
        <label className="block font-medium">
          画像URL
          <input
            name="image_url"
            required
            value={draftUrl}
            onChange={(event) => {
              const value = event.currentTarget.value;
              const problem = value && !isGameImageUrl(value.trim()) ? "有効な画像URLを指定してください。" : "";
              event.currentTarget.setCustomValidity(problem);
              setDraftUrl(value);
              setError(problem);
            }}
            placeholder="/img/example.png または https://…"
            aria-invalid={error ? true : undefined}
            className={adminInputClass}
          />
        </label>
      )}
      {mode === "upload" && (
        <>
          <label className="block font-medium">
            画像ファイル
            <input
              ref={input}
              type="file"
              name="image_file"
              required
              accept={gameImageMimes.join(",")}
              className={`${adminInputClass} file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-slate-200 file:px-3 file:py-1.5 file:font-medium hover:file:bg-slate-300`}
              aria-invalid={error ? true : undefined}
              onChange={async (event) => {
                const el = event.currentTarget;
                const file = el.files?.[0];
                setError("");
                setFilePreview(undefined);
                setChecking(!!file);
                el.setCustomValidity("");
                if (!file) {
                  delete el.dataset.imageValidation;
                  return;
                }

                el.dataset.imageValidation = "pending";
                const result = await validateGameImageFile(file);
                if (input.current !== el || el.files?.[0] !== file) return;

                const problem = "error" in result ? result.error : "";
                delete el.dataset.imageValidation;
                el.setCustomValidity(problem);
                setError(problem);
                setChecking(false);
                if (!problem) setFilePreview(URL.createObjectURL(file));
              }}
            />
          </label>
          <p className="text-xs text-slate-600">GIF・PNG・JPEG・WebP、4 MiB以下。</p>
          {(filePreview || error) && (
            <AdminButton onClick={() => {
              if (input.current) {
                input.current.value = "";
                input.current.setCustomValidity("");
                delete input.current.dataset.imageValidation;
              }
              setError("");
              setFilePreview(undefined);
              setChecking(false);
            }}>
              選択を解除
            </AdminButton>
          )}
        </>
      )}
      {error && <AdminFeedback state={{ status: "error", message: error }} />}
    </div>
  );
}
