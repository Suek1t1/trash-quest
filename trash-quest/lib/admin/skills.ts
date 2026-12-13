import type { SkillMaster } from "@/lib/use-game-data";

type SkillFields = Pick<SkillMaster, "name" | "mp_cost" | "power" | "unlock_level">;

export type SkillActionState = { status: "success" | "error"; message: string } | null;

export const skillIntegerMax = 2_147_483_647;

export function isSkillId(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function readInteger(formData: FormData, field: string, min: number) {
  const raw = formData.get(field);
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;

  const value = Number(raw);
  return value >= min && value <= skillIntegerMax ? value : null;
}

export function readSkillFields(formData: FormData): { values: SkillFields } | { error: string } {
  const name = formData.get("name");
  if (typeof name !== "string" || !name.trim()) return { error: "名前を入力してください。" };

  const mpCost = readInteger(formData, "mp_cost", 0);
  if (mpCost === null) return { error: "消費MPは0以上の整数で入力してください。" };

  const power = readInteger(formData, "power", 0);
  if (power === null) return { error: "威力は0以上の整数で入力してください。" };

  const unlockLevel = readInteger(formData, "unlock_level", 1);
  if (unlockLevel === null) return { error: "習得レベルは1以上の整数で入力してください。" };

  return { values: { name: name.trim(), mp_cost: mpCost, power, unlock_level: unlockLevel } };
}
