"use client";

import type { RefObject } from "react";
import type { AdminActionState } from "@/lib/admin/fields";
import { AdminDialogForm } from "./admin-dialog";

export function DeleteConfirmDialog({ kind, name, trigger, fallbackFocus, close, remove }: {
  kind: string;
  name: string;
  trigger: HTMLButtonElement;
  fallbackFocus: RefObject<HTMLElement | null>;
  close: () => void;
  remove: (previous: AdminActionState) => Promise<AdminActionState>;
}) {
  return (
    <AdminDialogForm
      title={`${kind}を削除しますか？`}
      trigger={trigger}
      fallbackFocus={fallbackFocus}
      close={close}
      action={remove}
      submitLabel="削除する"
      danger
    >
      <p className="break-words font-medium">{name}</p>
      <p className="mt-2 text-sm text-slate-600">他のデータから参照されている場合は削除できません。</p>
    </AdminDialogForm>
  );
}
