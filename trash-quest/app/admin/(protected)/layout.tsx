import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { logoutAdmin } from "../login/actions";
import { AdminNavigation } from "./components/admin-navigation";
import { GameScreenLink } from "./components/admin-page-header";
import { AdminButton, adminFocusClass } from "./components/admin-fields";

export const metadata: Metadata = {
  title: "管理画面 | TRASH QUEST",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="border-b border-slate-200">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <Link href="/admin" className={`rounded font-semibold text-slate-950 hover:underline ${adminFocusClass}`}>
              TrashQuest 管理画面
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <GameScreenLink href="/home" label="ゲームを開く" />
              <form action={logoutAdmin}>
                <AdminButton type="submit">ログアウト</AdminButton>
              </form>
            </div>
          </div>
        </div>
        <AdminNavigation />
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
