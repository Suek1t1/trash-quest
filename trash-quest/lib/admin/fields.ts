export type AdminActionState = { status: "success" | "error"; message: string } | null;
export type AdminNumberField<Name extends string = string> = {
  name: Name;
  label: string;
  min: number;
  initial: number;
};

export const integerMax = 2_147_483_647;

export function isMasterId(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

export function readNumbers<Name extends string>(
  form: FormData,
  fields: readonly AdminNumberField<Name>[],
): { values: Record<Name, number> } | { error: string } {
  const values = {} as Record<Name, number>;
  for (const { name, label, min } of fields) {
    const text = form.get(name);
    const value = typeof text === "string" && /^\d+$/.test(text) ? Number(text) : NaN;
    if (!Number.isInteger(value) || value < min || value > integerMax) {
      return { error: `${label}は${min}〜${integerMax}の整数で入力してください。` };
    }
    values[name] = value;
  }
  return { values };
}
