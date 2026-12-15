"use client";

import { useRef, useState, type ReactNode } from "react";
import type { AdminActionState } from "@/lib/admin/fields";
import { adminSections, type AdminSection } from "../sections";
import { AdminDialogForm, type AdminFormAction } from "./admin-dialog";
import { AdminButton, AdminFeedback } from "./admin-fields";
import { AdminPageHeader } from "./admin-page-header";
import { DeleteConfirmDialog } from "./delete-confirm-dialog";

type Selection =
  | { kind: "create"; trigger: HTMLButtonElement }
  | { kind: "edit" | "delete"; id: string; trigger: HTMLButtonElement };

export function AdminMasterList<Row extends { name: string }>({
  section, rows, getId, renderRows, renderFields, editSnapshot, validateFields, create, update, remove, deleted, error, editDisabledReason,
}: {
  section: AdminSection;
  rows: Row[] | null;
  getId: (row: Row) => string;
  renderRows: (rows: Row[], actions: (row: Row, spread?: boolean) => ReactNode) => ReactNode;
  renderFields: (row?: Row) => ReactNode;
  editSnapshot: (form: FormData, row: Row) => string;
  validateFields: (form: FormData, row?: Row) => string | undefined;
  create: AdminFormAction;
  update: (id: string, ...args: Parameters<AdminFormAction>) => ReturnType<AdminFormAction>;
  remove: (id: string, previous: AdminActionState) => Promise<AdminActionState>;
  deleted: boolean;
  error: boolean;
  editDisabledReason?: string;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [feedback, setFeedback] = useState<AdminActionState>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { name } = adminSections[section];
  const row = selection && selection.kind !== "create"
    ? rows?.find((entry) => getId(entry) === selection.id)
    : undefined;
  const close = () => setSelection(null);
  const editing = selection?.kind === "edit";
  const creating = selection?.kind === "create";

  function renderActions(entry: Row, spread = false) {
    const id = getId(entry);
    return (
      <div className={`flex gap-2 ${spread ? "flex-wrap justify-between" : ""}`}>
        <AdminButton
          aria-label={`${entry.name}を編集`}
          disabled={!!editDisabledReason}
          onClick={(event) => setSelection({ kind: "edit", id, trigger: event.currentTarget })}
        >
          編集
        </AdminButton>
        <AdminButton
          variant="danger"
          aria-label={`${entry.name}を削除`}
          onClick={(event) => setSelection({ kind: "delete", id, trigger: event.currentTarget })}
        >
          削除
        </AdminButton>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader section={section} headingRef={heading} action={
        <AdminButton
          variant="primary"
          disabled={!!editDisabledReason}
          onClick={(event) => setSelection({ kind: "create", trigger: event.currentTarget })}
        >
          <span aria-hidden="true">＋</span>新規追加
        </AdminButton>
      } />
      <AdminFeedback state={feedback ?? (deleted ? { status: "success", message: `${name}を削除しました。` } : null)} />
      {editDisabledReason && <AdminFeedback state={{ status: "error", message: editDisabledReason }} />}
      {error && <AdminFeedback state={{ status: "error", message: `${name}一覧を取得できませんでした。` }} />}
      {rows?.length === 0 && <p className="rounded-lg border border-slate-200 bg-white px-4 py-6 text-sm">{name}はまだ登録されていません。</p>}
      {!!rows?.length && renderRows(rows, renderActions)}
      {selection && !editDisabledReason && (creating || (editing && row)) && (
        <AdminDialogForm
          title={`${name}を${editing ? "編集" : "追加"}`}
          detail={editing && row ? `ID: ${getId(row)}` : undefined}
          trigger={selection.trigger}
          fallbackFocus={heading}
          close={close}
          action={editing && row ? update.bind(null, getId(row)) : create}
          editSnapshot={editing && row ? (form) => editSnapshot(form, row) : undefined}
          validateFields={(form) => validateFields(form, row)}
          submitLabel={editing ? "変更を保存" : "追加する"}
          onSaved={(result) => {
            setFeedback(result);
            close();
          }}
        >
          {renderFields(row)}
        </AdminDialogForm>
      )}
      {selection?.kind === "delete" && row && (
        <DeleteConfirmDialog kind={name} name={row.name} trigger={selection.trigger} fallbackFocus={heading} close={close} remove={remove.bind(null, getId(row))} />
      )}
    </div>
  );
}
