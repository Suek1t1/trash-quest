import type { SkillMaster } from "@/lib/use-game-data";
import { readNumbers } from "./fields";

type SkillFields = Pick<SkillMaster, "name" | "mp_cost" | "power" | "unlock_level">;

export const skillNumbers = [
  { name: "mp_cost", label: "消費MP", min: 0, initial: 0 },
  { name: "power", label: "威力", min: 0, initial: 0 },
  { name: "unlock_level", label: "習得レベル", min: 1, initial: 1 },
] as const;

export function readSkillFields(formData: FormData): { values: SkillFields } | { error: string } {
  const name = formData.get("name");
  if (typeof name !== "string" || !name.trim()) return { error: "名前を入力してください。" };

  const numbers = readNumbers(formData, skillNumbers);
  if ("error" in numbers) return numbers;
  return { values: { name: name.trim(), ...numbers.values } };
}
