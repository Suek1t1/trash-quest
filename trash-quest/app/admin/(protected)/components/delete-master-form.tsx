"use client";

import { useActionState, useRef } from "react";
import type { AdminActionState } from "@/lib/admin/fields";
import { AdminFeedback, adminDangerClass, adminDangerOutlineClass, adminSecondaryClass } from "./admin-fields";

export function DeleteMasterForm({
  remove,
  name,
}: {
  remove: (previous: AdminActionState) => Promise<AdminActionState>;
  name: string;
}) {
  const [state, action, pending] = useActionState(remove, null);
  const disclosure = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  return (
    <details ref={disclosure}>
      <summary ref={summary} className={`list-none [&::-webkit-details-marker]:hidden ${adminDangerOutlineClass}`} aria-label={`${name}を削除`}>
        削除
      </summary>
      <form action={action} className="mt-2 min-w-52 space-y-2 rounded-md border border-red-300 bg-red-50 p-3">
        <p className="break-words font-medium">「{name}」を削除しますか？</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            className={adminSecondaryClass}
            onClick={() => {
              disclosure.current?.removeAttribute("open");
              summary.current?.focus();
            }}
          >
            キャンセル
          </button>
          <button type="submit" disabled={pending} className={adminDangerClass}>
            {pending ? "削除中…" : "削除を確定"}
          </button>
        </div>
        <AdminFeedback state={state} />
      </form>
    </details>
  );
}
