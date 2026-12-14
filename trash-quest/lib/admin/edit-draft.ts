import { defaultItemImageUrl } from "../item-image";
import type { AdminNumberField } from "./fields";

function imageDraft(form: FormData, currentImage: string) {
  const mode = form.get("image_mode");
  if (mode === "default") return defaultItemImageUrl;
  if (mode === "upload" && form.get("image_file") instanceof File) return { upload: true };
  const url = form.get("image_url");
  if (mode === "url" && typeof url === "string" && url !== "") {
    return url.trim() || { invalidUrl: url };
  }
  return currentImage;
}

export function adminEditSnapshot(form: FormData, numbers: readonly AdminNumberField[], currentImage?: string): string {
  const fields: [string, string | number][] = [];
  for (const [name, value] of form) {
    if (typeof value !== "string" || ["image_mode", "image_url", "skill_ids"].includes(name)) continue;
    if (numbers.some((field) => field.name === name)) {
      const number = /^\d+$/.test(value) ? Number(value) : NaN;
      fields.push([name, Number.isSafeInteger(number) ? number : value]);
    } else {
      fields.push([name, value.trim()]);
    }
  }
  fields.sort(([left], [right]) => left.localeCompare(right));
  const skills = [...new Set(form.getAll("skill_ids"))].sort();
  return JSON.stringify([fields, skills, currentImage === undefined ? null : imageDraft(form, currentImage)]);
}
