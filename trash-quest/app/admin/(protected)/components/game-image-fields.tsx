"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { acceptsGameImageSize, gameImageMimes, isGameImageUrl } from "@/lib/admin/images";
import { adminInputClass } from "./admin-fields";

export function GameImageFields({ imageUrl = "" }: { imageUrl?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [draftUrl, setDraftUrl] = useState<string>();
  const [filePreview, setFilePreview] = useState<string>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (filePreview) return () => URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  useEffect(() => {
    const fileInput = input.current;
    const form = fileInput?.form;
    function reset() {
      fileInput?.setCustomValidity("");
      setDraftUrl(undefined);
      setFilePreview(undefined);
      setError("");
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  const url = (draftUrl ?? imageUrl).trim();
  const preview = filePreview ?? (isGameImageUrl(url) ? url : undefined);

  return (
    <div className="space-y-2 sm:col-span-2">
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
          className={adminInputClass}
          onChange={(event) => {
            const el = event.currentTarget;
            const file = el.files?.[0];
            let problem = "";
            if (file && !acceptsGameImageSize(file.size)) problem = "画像は空でない4 MiB以下のファイルを選んでください。";
            else if (file?.type && !gameImageMimes.some((mime) => mime === file.type)) {
              problem = "GIF・PNG・JPEG・WebPの画像を選んでください。";
            }
            if (problem) el.value = "";
            el.setCustomValidity(problem);
            setError(problem);
            setFilePreview(file && !problem ? URL.createObjectURL(file) : undefined);
          }}
        />
      </label>
      <p className="text-xs text-slate-600">GIF・PNG・JPEG・WebP、4 MiB以下。ファイルを選ぶと画像URLより優先されます。</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {(filePreview || error) && (
        <button
          type="button"
          className="underline"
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
        </button>
      )}
      {preview && (
        <Image src={preview} alt="画像のプレビュー" width={128} height={96} unoptimized className="h-24 w-32 rounded border border-slate-200 object-contain" />
      )}
    </div>
  );
}
