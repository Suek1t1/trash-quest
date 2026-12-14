import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { logoutAdmin } from "../login/actions";
import { AdminNavigation } from "./components/admin-navigation";
import { GameScreenLink } from "./components/admin-page-header";
import { adminSecondaryClass } from "./components/admin-fields";

export const metadata: Metadata = {
  title: "管理画面 | TRASH QUEST",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/admin" className="rounded font-semibold text-slate-900 underline underline-offset-4 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
            TrashQuest 管理画面
          </Link>
          <AdminNavigation />
          <div className="flex flex-wrap items-center gap-2">
            <GameScreenLink href="/home" label="ゲームホーム" />
            <form action={logoutAdmin}>
              <button type="submit" className={adminSecondaryClass}>ログアウト</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
