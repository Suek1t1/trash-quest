import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";

export default async function AdminPage() {
  await requireAdmin();

  return (
    <>
      <h1 className="text-2xl font-semibold">マスタ管理</h1>
      <Link
        href="/admin/skills"
        className="mt-4 inline-block rounded-md border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-50"
      >
        スキル管理
      </Link>
    </>
  );
}
