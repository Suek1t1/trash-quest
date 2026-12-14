import { adminSections } from "../sections";
import { adminSecondaryClass } from "./admin-fields";

export function GameScreenLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={adminSecondaryClass}>
      {label}を開く <span className="text-xs">（別タブ）</span>
    </a>
  );
}

export function AdminPageHeader({ section }: { section: keyof typeof adminSections }) {
  const { label, games } = adminSections[section];
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{label}</h1>
      <div className="flex flex-wrap gap-2">
        {games.map((game) => <GameScreenLink key={game.href} {...game} />)}
      </div>
    </div>
  );
}
