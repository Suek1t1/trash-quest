"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useId, useLayoutEffect, useRef, type FormEvent, type ReactNode, type RefObject } from "react";
import type { AdminActionState } from "@/lib/admin/fields";
import { AdminButton, AdminFeedback, adminFocusClass } from "./admin-fields";

type DialogProps = {
  title: string;
  detail?: ReactNode;
  trigger: HTMLButtonElement;
  fallbackFocus: RefObject<HTMLElement | null>;
  close: () => void;
  children: ReactNode;
};

export function AdminDialog({ title, detail, trigger, fallbackFocus, close, children, busy, compact }: DialogProps & {
  busy: boolean;
  compact: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const detailId = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    element.querySelector<HTMLElement>("[data-dialog-focus]")?.focus();
    return () => {
      element.close();
      requestAnimationFrame(() => {
        if (element.open) return;
        const target = trigger.isConnected ? trigger : fallbackFocus.current;
        target?.focus({ preventScroll: true });
      });
    };
  }, [fallbackFocus, trigger]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={detail ? detailId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/45 open:flex sm:max-h-[calc(100dvh-3rem)] ${compact ? "max-w-md" : "max-w-2xl"}`}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
        <div className="min-w-0 self-center">
          <h2 id={titleId} className="text-lg font-semibold text-slate-950">{title}</h2>
          {detail && <p id={detailId} className="mt-1 break-all text-sm text-slate-600">{detail}</p>}
        </div>
        <button
          type="button"
          aria-label="閉じる"
          disabled={busy}
          onClick={close}
          className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-md text-2xl text-slate-700 enabled:hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 ${adminFocusClass}`}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {children}
    </dialog>
  );
}

export type AdminFormAction = (previous: AdminActionState, form: FormData) => Promise<AdminActionState>;

export function AdminDialogForm({
  action, submitLabel, onSaved, danger = false, children, ...dialog
}: DialogProps & {
  action: AdminFormAction;
  submitLabel: string;
  onSaved?: (result: NonNullable<AdminActionState>) => void;
  danger?: boolean;
}) {
  const submitting = useRef(false);
  const [state, submit, pending] = useActionState(async (previous: AdminActionState, data: FormData) => {
    try {
      const result = await action(previous, data);
      if (result?.status === "success") onSaved?.(result);
      return result;
    } catch (error) {
      unstable_rethrow(error);
      return {
        status: "error",
        message: "操作の結果を確認できませんでした。一覧を再読み込みして反映状況を確認してください。",
      } satisfies NonNullable<AdminActionState>;
    } finally {
      submitting.current = false;
    }
  }, null);

  function close() {
    if (!pending && !submitting.current) dialog.close();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || submitting.current) return;
    const data = new FormData(event.currentTarget);
    submitting.current = true;
    // Dispatch without a form action so React does not reset files or fields on a validation error.
    startTransition(() => submit(data));
  }

  return (
    <AdminDialog {...dialog} compact={danger} busy={pending} close={close}>
      <form onSubmit={handleSubmit} aria-busy={pending} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 overflow-y-auto px-4 py-4 sm:px-6">
          <fieldset disabled={pending} className="min-w-0">{children}</fieldset>
        </div>
        <div className="shrink-0 space-y-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          {state?.status === "error" && <AdminFeedback state={state} />}
          <div className="flex flex-wrap justify-end gap-2">
            <AdminButton onClick={close} disabled={pending} data-dialog-focus={danger ? "" : undefined}>
              キャンセル
            </AdminButton>
            <AdminButton type="submit" variant={danger ? "dangerConfirm" : "primary"} disabled={pending}>
              {pending ? (danger ? "削除中…" : "保存中…") : submitLabel}
            </AdminButton>
          </div>
        </div>
      </form>
    </AdminDialog>
  );
}
