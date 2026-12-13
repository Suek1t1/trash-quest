import type { CharacterMaster } from "@/lib/use-game-data";
import { isMasterId, readNumbers } from "./fields";

type CharacterFields = Omit<CharacterMaster, "character_id" | "image_url">;

export const characterNumbers = [
  { name: "base_max_hp", label: "基礎HP", min: 1, initial: 100 },
  { name: "base_max_mp", label: "基礎MP", min: 0, initial: 30 },
  { name: "base_attack", label: "基礎攻撃力", min: 0, initial: 18 },
  { name: "base_defense", label: "基礎防御力", min: 0, initial: 10 },
] as const;

export function readCharacterFields(form: FormData): { values: CharacterFields } | { error: string } {
  const name = form.get("name");
  if (typeof name !== "string" || !name.trim()) return { error: "名前を入力してください。" };
  const numbers = readNumbers(form, characterNumbers);
  if ("error" in numbers) return numbers;

  const skills = form.getAll("skill_ids");
  if (!skills.every(isMasterId)) return { error: "選択したスキルIDが無効です。" };
  return { values: { name: name.trim(), ...numbers.values, skills: [...new Set(skills)] } };
}
