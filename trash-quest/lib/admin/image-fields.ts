import { defaultItemImageUrl } from "../item-image";
import { isGameImageUrl } from "./images";

export type GameAssetFolder = "characters" | "items";
export type GameImageMode = "keep" | "default" | "upload" | "url";

export function gameImageModes(folder: GameAssetFolder, editing: boolean): GameImageMode[] {
  const modes: GameImageMode[] = [];
  if (editing) modes.push("keep");
  if (folder === "items") modes.push("default");
  return [...modes, "upload", "url"];
}

type GameImageInput =
  | { mode: "keep" }
  | { mode: "default" | "url"; imageUrl: string }
  | { mode: "upload"; file: File };

export function readGameImageInput(form: FormData, folder: GameAssetFolder, editing: boolean): GameImageInput | { error: string } {
  const mode = form.get("image_mode");
  const file = form.get("image_file");
  const url = form.get("image_url");
  if (!gameImageModes(folder, editing).some((allowed) => allowed === mode)) {
    return { error: "使用できる画像の設定方法を選んでください。" };
  }
  if ((mode !== "upload" && file !== null) || (mode !== "url" && url !== null)) {
    return { error: "選択した設定方法に対応する画像だけを指定してください。" };
  }
  if (mode === "keep") return { mode };
  if (mode === "default") return { mode, imageUrl: defaultItemImageUrl };
  if (mode === "upload") {
    return file instanceof File ? { mode, file } : { error: "アップロードする画像ファイルを選んでください。" };
  }
  const imageUrl = typeof url === "string" ? url.trim() : "";
  if (!isGameImageUrl(imageUrl)) return { error: "有効な画像URLを指定してください。" };
  return { mode: "url", imageUrl };
}
