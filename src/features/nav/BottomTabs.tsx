export type Tab = 'markets' | 'chart' | 'settings';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'markets',
    label: 'Mercados',
    icon: (
      <path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" />
    ),
  },
  {
    id: 'chart',
    label: 'Gráfico',
    icon: (
      <>
        <path d="M7 4v16M17 4v16" strokeLinecap="round" />
        <rect x="5" y="8" width="4" height="7" rx="1" />
        <rect x="15" y="6" width="4" height="9" rx="1" />
      </>
    ),
  },
  {
    id: 'settings',
    label: 'Ajustes',
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.5v3M12 18.5v3M4.2 6.2l2.1 2.1M17.7 15.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 17.8l2.1-2.1M17.7 8.3l2.1-2.1" strokeLinecap="round" />
      </>
    ),
  },
];

/** Barra inferior del móvil. Cambiar de pestaña no añade entradas al historial. */
export function BottomTabs({ value, onChange }: { value: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      role="tablist"
      aria-label="Secciones"
      className="flex shrink-0 border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {TABS.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              active ? 'text-accent' : 'text-muted'
            }`}
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              {t.icon}
            </svg>
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}
