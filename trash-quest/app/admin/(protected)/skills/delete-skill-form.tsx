"use client";

import { useActionState } from "react";
import { deleteSkill } from "@/lib/admin/skill-actions";

export function DeleteSkillForm({ skillId, name }: { skillId: string; name: string }) {
  const [state, action, pending] = useActionState(deleteSkill.bind(null, skillId), null);

  return (
    <details>
      <summary className="cursor-pointer whitespace-nowrap text-red-700" aria-label={`${name}を削除`}>
        削除
      </summary>
      <form action={action} className="mt-2 min-w-52 space-y-2">
        <p>「{name}」を削除しますか？</p>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-red-700 px-3 py-1.5 font-medium text-red-700 disabled:opacity-60"
        >
          {pending ? "削除中…" : "削除する"}
        </button>
        {state && <p role="alert" className="text-red-700">{state.message}</p>}
      </form>
    </details>
  );
}
