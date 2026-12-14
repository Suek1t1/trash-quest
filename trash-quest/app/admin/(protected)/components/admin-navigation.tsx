"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { adminSections } from "../sections";
import { adminSecondaryClass } from "./admin-fields";

export function AdminNavigation() {
  const current = useSelectedLayoutSegment();
  return (
    <nav aria-label="マスタ管理" className="order-last flex w-full flex-wrap gap-2 sm:order-none sm:w-auto">
      {Object.entries(adminSections).map(([segment, { label }]) => (
        <Link
          key={segment}
          href={`/admin/${segment}`}
          aria-current={segment === current ? "page" : undefined}
          className={`${adminSecondaryClass} aria-[current=page]:border-slate-900 aria-[current=page]:bg-slate-900 aria-[current=page]:text-white`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
