import { integerMax, type AdminActionState, type AdminNumberField } from "@/lib/admin/fields";

export const adminInputClass = "mt-1 block w-full rounded-md border border-slate-400 bg-white px-3 py-2";
export const adminSaveClass = "rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60";

export function AdminFeedback({ state }: { state: AdminActionState }) {
  if (!state) return null;
  const isError = state.status === "error";
  return (
    <p role={isError ? "alert" : "status"} className={isError ? "text-sm text-red-700" : "text-sm text-green-800"}>
      {state.message}
    </p>
  );
}

export function AdminNumberFields<Name extends string>({
  fields,
  record,
}: {
  fields: readonly AdminNumberField<Name>[];
  record?: Record<Name, number>;
}) {
  return fields.map(({ name, label, min, initial }) => (
    <label key={name} className="block font-medium">
      {label}
      <input
        type="number"
        name={name}
        min={min}
        max={integerMax}
        step={1}
        defaultValue={record?.[name] ?? initial}
        required
        className={adminInputClass}
      />
    </label>
  ));
}
