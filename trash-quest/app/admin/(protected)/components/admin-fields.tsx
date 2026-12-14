import type { ReactNode } from "react";
import { integerMax, type AdminActionState, type AdminNumberField } from "@/lib/admin/fields";

const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const controlClass = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-md border px-3 py-2 text-sm font-medium ${focusClass} disabled:cursor-not-allowed disabled:opacity-60`;
export const adminInputClass = `mt-1 block w-full rounded-md border border-slate-400 bg-white px-3 py-2 ${focusClass}`;
export const adminSaveClass = `${controlClass} border-slate-900 bg-slate-900 text-white hover:bg-slate-700`;
export const adminSecondaryClass = `${controlClass} border-slate-400 bg-white text-slate-900 hover:bg-slate-100`;
export const adminDangerClass = `${controlClass} border-red-700 bg-red-700 text-white hover:bg-red-800`;
export const adminDangerOutlineClass = `${controlClass} border-red-700 bg-white text-red-800 hover:bg-red-50`;

export function AdminDisclosure({
  label,
  subject,
  primary = false,
  children,
}: {
  label: string;
  subject?: string;
  primary?: boolean;
  children: ReactNode;
}) {
  return (
    <details className={primary ? "group/disclosure rounded-lg border border-slate-300 bg-white p-4" : "group/disclosure"}>
      <summary className={`list-none [&::-webkit-details-marker]:hidden ${primary ? adminSaveClass : adminSecondaryClass}`}>
        <span className="group-open/disclosure:hidden">{label}</span>
        <span className="hidden group-open/disclosure:inline">閉じる<span className="sr-only">（{label}）</span></span>
        {subject && <span className="sr-only">（{subject}）</span>}
      </summary>
      <div className="mt-3 min-w-52 border-l-2 border-slate-300 pl-3">{children}</div>
    </details>
  );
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
