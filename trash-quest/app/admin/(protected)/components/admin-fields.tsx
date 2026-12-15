import type { ComponentPropsWithoutRef } from "react";
import { integerMax, type AdminActionState, type AdminNumberField } from "@/lib/admin/fields";

export const adminFocusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const control = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-md border px-3 py-2 text-sm font-medium whitespace-nowrap ${adminFocusClass} disabled:cursor-not-allowed disabled:opacity-60`;
export const adminInputClass = `mt-1 block w-full min-w-0 rounded-md border border-slate-400 bg-white px-3 py-2 ${adminFocusClass}`;
export const adminButtonClass = {
  primary: `${control} border-slate-900 bg-slate-900 text-white enabled:hover:bg-slate-700`,
  secondary: `${control} border-slate-400 bg-white text-slate-900 enabled:hover:bg-slate-100`,
  danger: `${control} border-red-300 bg-white text-red-800 enabled:hover:bg-red-50`,
  dangerConfirm: `${control} border-red-700 bg-red-700 text-white enabled:hover:bg-red-800`,
};

export function AdminButton({
  variant = "secondary",
  type = "button",
  ...props
}: Omit<ComponentPropsWithoutRef<"button">, "className"> & { variant?: keyof typeof adminButtonClass }) {
  return <button {...props} type={type} className={adminButtonClass[variant]} />;
}

export function AdminFeedback({ state }: { state: AdminActionState }) {
  if (!state) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-md border px-3 py-2 text-sm ${isError ? "border-red-300 bg-red-50 text-red-900" : "border-green-300 bg-green-50 text-green-900"}`}
    >
      <strong className="mr-2">{isError ? "エラー" : "完了"}</strong>{state.message}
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
