import type { ReactNode, Ref } from "react";
import Link from "next/link";
import { adminSections, type AdminSection } from "../sections";
import { adminButtonClass, adminFocusClass } from "./admin-fields";

export function GameScreenLink({ href, label, button = false }: { href: string; label: string; button?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={`${label}（新しいタブ）`}
      className={button ? `${adminButtonClass.secondary} hover:bg-slate-100` : `inline-flex min-h-10 items-center gap-1 rounded px-1 text-sm font-medium text-slate-700 underline underline-offset-4 hover:text-slate-950 ${adminFocusClass}`}
    >
      {label} <span aria-hidden="true">↗</span>
    </a>
  );
}

export function AdminSectionCard({ section }: { section: AdminSection }) {
  const { href, label, description, games } = adminSections[section];
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-950">{label}</h2>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link href={href} aria-label={`${label}を開く`} className={`${adminButtonClass.secondary} hover:bg-slate-100`}>
          管理する <span aria-hidden="true">→</span>
        </Link>
        <div className="flex flex-wrap gap-x-3">
          {games.map((game) => <GameScreenLink key={game.href} {...game} />)}
        </div>
      </div>
    </li>
  );
}

export function AdminPageHeader({ section, action, headingRef }: {
  section: AdminSection;
  action: ReactNode;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const info = adminSections[section];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-950">{info.label}</h1>
        {action}
      </div>
      <p className="text-sm text-slate-600">{info.description}</p>
      <div className="flex flex-wrap gap-2">
        {info.games.map((game) => <GameScreenLink key={game.href} {...game} button />)}
      </div>
      {"gameNote" in info && <p className="text-sm text-slate-600">{info.gameNote}</p>}
    </div>
  );
}
