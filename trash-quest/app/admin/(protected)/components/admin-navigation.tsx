"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { adminSections } from "../sections";
import { adminFocusClass } from "./admin-fields";

const links = [
  { segment: null, href: "/admin", name: "概要" },
  ...Object.entries(adminSections).map(([segment, { href, name }]) => ({ segment, href, name })),
];

export function AdminNavigation() {
  const current = useSelectedLayoutSegment();
  return (
    <nav aria-label="管理画面" className="mx-auto flex max-w-5xl flex-wrap gap-x-2 px-3 sm:gap-x-4 sm:px-6">
      {links.map(({ segment, href, name }) => (
        <Link
          key={href}
          href={href}
          aria-current={segment === current ? "page" : undefined}
          className={`border-b-2 border-transparent px-2 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-950 aria-[current=page]:border-slate-900 aria-[current=page]:font-semibold aria-[current=page]:text-slate-950 ${adminFocusClass}`}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
