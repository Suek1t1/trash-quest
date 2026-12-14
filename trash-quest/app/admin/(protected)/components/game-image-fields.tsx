"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gameImageMimes, isGameImageUrl, validateGameImageFile } from "@/lib/admin/images";
import { AdminButton, AdminFeedback, adminInputClass } from "./admin-fields";

export function GameImageFields({ imageUrl = "", children }: { imageUrl?: string; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [draftUrl, setDraftUrl] = useState<string>();
  const [filePreview, setFilePreview] = useState<string>();
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const field = input.current;
    const form = field?.form;
    if (!form) return;

    // Omit the empty File that FormData creates for an unselected input.
    function omitUnselectedFile(event: FormDataEvent) {
      if (!field?.files?.length) event.formData.delete("image_file");
    }

    form.addEventListener("formdata", omitUnselectedFile);
    return () => form.removeEventListener("formdata", omitUnselectedFile);
  }, []);

  useEffect(() => {
    if (filePreview) return () => URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const url = (draftUrl ?? imageUrl).trim();
  const preview = filePreview ?? (isGameImageUrl(url) ? url : undefined);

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
      <label className="block font-medium">
        画像URL
        <input
          name="image_url"
          defaultValue={imageUrl}
          onChange={(event) => setDraftUrl(event.currentTarget.value)}
          placeholder="/img/example.png または https://…"
          className={adminInputClass}
        />
      </label>
      <label className="block font-medium">
        画像ファイル
        <input
          ref={input}
          type="file"
          name="image_file"
          accept={gameImageMimes.join(",")}
          className={`${adminInputClass} file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-slate-200 file:px-3 file:py-1.5 file:font-medium hover:file:bg-slate-300`}
          aria-invalid={error ? true : undefined}
          onChange={async (event) => {
            const el = event.currentTarget;
            const file = el.files?.[0];
            setError("");
            setFilePreview(undefined);
            el.setCustomValidity(file ? "画像ファイルを確認しています。" : "");
            if (!file) return;

            const result = await validateGameImageFile(file);
            if (input.current !== el || el.files?.[0] !== file) return;

            const problem = "error" in result ? result.error : "";
            el.setCustomValidity(problem);
            setError(problem);
            if (!problem) setFilePreview(URL.createObjectURL(file));
          }}
        />
      </label>
      <p className="text-xs text-slate-600">GIF・PNG・JPEG・WebP、4 MiB以下。ファイルを選ぶと画像URLより優先されます。</p>
      {error && <AdminFeedback state={{ status: "error", message: error }} />}
      {(filePreview || error) && (
        <AdminButton
          onClick={() => {
            if (input.current) {
              input.current.value = "";
              input.current.setCustomValidity("");
            }
            setError("");
            setFilePreview(undefined);
          }}
        >
          選択を解除
        </AdminButton>
      )}
    </div>
  );
}
