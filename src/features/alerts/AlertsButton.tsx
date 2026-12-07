import { useAlerts } from '../../state/alertsStore';

/** Campana de la cabecera: abre los avisos de precio; el número dice cuántos hay en este mercado. */
export function AlertsButton({ market, onOpen }: { market: string; onOpen: () => void }) {
  const count = useAlerts((s) => s.alerts.filter((a) => a.market === market).length);
  return (
    <button
      type="button"
      onClick={onOpen}
      title="Avisos de precio"
      aria-label={count ? `Avisos de precio (${count} en este mercado)` : 'Avisos de precio'}
      className="relative grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:text-text md:size-9"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill={count ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" />
        <path d="M10 20.5a2 2 0 0 0 4 0" />
      </svg>
      {count ? (
        <span className="num absolute top-0 right-0 grid size-[18px] place-items-center rounded-full bg-accent-solid text-xs leading-none text-white" aria-hidden>
          {count}
        </span>
      ) : null}
    </button>
  );
}
