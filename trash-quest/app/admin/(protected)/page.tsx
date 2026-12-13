import { requireAdmin } from "@/lib/admin/auth";

export default async function AdminPage() {
  await requireAdmin();

  return <h1 className="text-2xl font-semibold">マスタ管理</h1>;
}
