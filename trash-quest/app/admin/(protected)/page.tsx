import { requireAdmin } from "@/lib/admin/auth";
import { AdminSectionCard } from "./components/admin-page-header";
import { adminSections, type AdminSection } from "./sections";

export default async function AdminPage() {
  await requireAdmin();

  return (
    <>
      <h1 className="text-2xl font-semibold text-slate-950">マスタ管理</h1>
      <p className="mt-2 text-sm text-slate-600">ゲームコンテンツの追加・編集・動作確認を行います。</p>
      <ul className="mt-6 grid max-w-3xl gap-4">
        {(Object.keys(adminSections) as AdminSection[]).map((section) => <AdminSectionCard key={section} section={section} />)}
      </ul>
    </>
  );
}
