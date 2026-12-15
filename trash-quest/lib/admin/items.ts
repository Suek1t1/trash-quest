import type { ItemMaster } from "@/lib/use-game-data";
import { readNumbers } from "./fields";

type ItemFields = Omit<ItemMaster, "item_id" | "image_url">;

export const itemNumbers = [
  { name: "price", label: "価格", min: 0, initial: 0 },
  { name: "heal_hp", label: "HP回復量", min: 0, initial: 0 },
  { name: "heal_mp", label: "MP回復量", min: 0, initial: 0 },
] as const;

export function readItemFields(form: FormData): { values: ItemFields } | { error: string } {
  const name = form.get("name");
  if (typeof name !== "string" || !name.trim()) return { error: "名前を入力してください。" };
  const description = form.get("description");
  if (typeof description !== "string") return { error: "説明文が無効です。" };
  const numbers = readNumbers(form, itemNumbers);
  if ("error" in numbers) return numbers;
  return { values: { name: name.trim(), description: description.trim(), ...numbers.values } };
}
