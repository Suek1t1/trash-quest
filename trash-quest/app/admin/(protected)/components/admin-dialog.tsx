"use client";

import { unstable_rethrow } from "next/navigation";
import {
  createContext, startTransition, useActionState, useCallback, useContext, useId, useLayoutEffect,
  useRef, useState, type FormEvent, type ReactNode, type RefObject,
} from "react";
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

const FormRefreshContext = createContext<(() => void) | null>(null);

export function useAdminFormRefresh() {
  return useContext(FormRefreshContext);
}

type FormStatus = { dirty: boolean; valid: boolean; checking: boolean; error?: string };

export function AdminDialogForm({
  action, submitLabel, onSaved, editSnapshot, validateFields, danger = false, children, ...dialog
}: DialogProps & {
  action: AdminFormAction;
  submitLabel: string;
  onSaved?: (result: NonNullable<AdminActionState>) => void;
  editSnapshot?: (form: FormData) => string;
  validateFields?: (form: FormData) => string | undefined;
  danger?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const initialSnapshot = useRef<string | undefined>(undefined);
  const dismissTarget = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [formStatus, setFormStatus] = useState<FormStatus>({ dirty: false, valid: !validateFields, checking: false });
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

  const readStatus = useCallback((form: HTMLFormElement, data: FormData): FormStatus => {
    const snapshot = editSnapshot?.(data);
    initialSnapshot.current ??= snapshot;
    const checking = !!form.querySelector('[data-image-validation="pending"]');
    const error = validateFields?.(data);
    return { dirty: snapshot !== initialSnapshot.current, valid: !error && form.matches(":valid"), checking, error };
  }, [editSnapshot, validateFields]);

  const refresh = useCallback(() => {
    const form = formRef.current;
    if (!form || pending || submitting.current || confirmDiscard) return;
    const next = readStatus(form, new FormData(form));
    setFormStatus((current) => (
      current.dirty === next.dirty && current.valid === next.valid &&
      current.checking === next.checking && current.error === next.error ? current : next
    ));
  }, [confirmDiscard, pending, readStatus]);

  useLayoutEffect(() => {
    refresh();
  }, [refresh]);

  useLayoutEffect(() => {
    if (confirmDiscard) {
      formRef.current?.querySelector<HTMLElement>("[data-continue-editing]")?.focus();
    } else if (dismissTarget.current) {
      dismissTarget.current.focus();
      dismissTarget.current = null;
    }
  }, [confirmDiscard]);

  function close() {
    if (pending || submitting.current) return;
    if (confirmDiscard) {
      setConfirmDiscard(false);
      return;
    }
    const form = formRef.current;
    if (!editSnapshot || !form || !readStatus(form, new FormData(form)).dirty) {
      dialog.close();
      return;
    }
    dismissTarget.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirmDiscard(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || submitting.current || confirmDiscard) return;
    const data = new FormData(event.currentTarget);
    const next = readStatus(event.currentTarget, data);
    if (!next.valid || next.checking || (editSnapshot && !next.dirty)) {
      setFormStatus(next);
      return;
    }
    submitting.current = true;
    // Dispatch without a form action so React does not reset files or fields on a validation error.
    startTransition(() => submit(data));
  }

  return (
    <AdminDialog {...dialog} compact={danger} busy={pending} close={close}>
      <form ref={formRef} onInput={refresh} onSubmit={handleSubmit} aria-busy={pending || formStatus.checking} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 overflow-y-auto px-4 py-4 sm:px-6">
          <fieldset disabled={pending} inert={confirmDiscard} className="min-w-0">
            <FormRefreshContext.Provider value={refresh}>{children}</FormRefreshContext.Provider>
          </fieldset>
        </div>
        <div className="shrink-0 space-y-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          {confirmDiscard ? (
            <>
              <p className="text-sm font-medium" role="alert">保存していない変更を破棄しますか？</p>
              <div className="flex flex-wrap justify-end gap-2">
                <AdminButton onClick={() => setConfirmDiscard(false)} data-continue-editing="">編集を続ける</AdminButton>
                <AdminButton onClick={dialog.close} variant="danger">破棄する</AdminButton>
              </div>
            </>
          ) : (
            <>
              {state?.status === "error" && <AdminFeedback state={state} />}
              {formStatus.checking && <p role="status" className="text-sm">画像ファイルを確認しています。</p>}
              {!formStatus.checking && !formStatus.valid && formStatus.dirty && (
                <p className="text-sm text-slate-700">{formStatus.error ?? "入力内容を確認してください。"}</p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <AdminButton onClick={close} disabled={pending} data-dialog-focus={danger ? "" : undefined}>
                  キャンセル
                </AdminButton>
                <AdminButton
                  type="submit"
                  variant={danger ? "dangerConfirm" : "primary"}
                  disabled={pending || formStatus.checking || !formStatus.valid || (!!editSnapshot && !formStatus.dirty)}
                >
                  {pending ? (danger ? "削除中…" : "保存中…") : submitLabel}
                </AdminButton>
              </div>
            </>
          )}
        </div>
      </form>
    </AdminDialog>
  );
}
