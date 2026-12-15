"use client";

import { useActionState } from "react";
import { loginAdmin } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(loginAdmin, null);

  return (
    <form action={action} className="mt-6 space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <label className="block text-sm font-medium">
          メールアドレス
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            className="mt-1 block w-full rounded-md border border-slate-400 bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium">
          パスワード
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            className="mt-1 block w-full rounded-md border border-slate-400 bg-white px-3 py-2"
          />
        </label>
        <button
          type="submit"
          className="w-full rounded-md bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {pending ? "ログイン中…" : "ログイン"}
        </button>
      </fieldset>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
