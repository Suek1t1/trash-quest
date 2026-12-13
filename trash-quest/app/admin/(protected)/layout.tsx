import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { logoutAdmin } from "../login/actions";

export const metadata: Metadata = {
  title: "管理画面 | TRASH QUEST",
  robots: { index: false, follow: false },
};

const masterLinks = [
  ["/admin/skills", "スキル"],
  ["/admin/items", "アイテム"],
  ["/admin/characters", "キャラクター"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/admin" className="font-semibold text-slate-900 underline-offset-4 hover:underline">
            TrashQuest 管理画面
          </Link>
          <nav aria-label="マスタ管理" className="order-last flex w-full flex-wrap gap-x-4 gap-y-2 text-sm sm:order-none sm:w-auto">
            {masterLinks.map(([href, label]) => (
              <Link key={href} href={href} className="py-1 underline-offset-4 hover:underline">{label}</Link>
            ))}
          </nav>
          <form action={logoutAdmin}>
            <button type="submit" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100">
              ログアウト
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
