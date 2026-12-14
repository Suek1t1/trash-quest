import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { adminSecondaryClass } from "./components/admin-fields";
import { adminSections } from "./sections";

export default async function AdminPage() {
  await requireAdmin();

  return (
    <>
      <h1 className="text-2xl font-semibold">マスタ管理</h1>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {Object.entries(adminSections).map(([section, { label }]) => (
          <Link key={section} href={`/admin/${section}`} className={adminSecondaryClass}>
            {label} <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </>
  );
}
