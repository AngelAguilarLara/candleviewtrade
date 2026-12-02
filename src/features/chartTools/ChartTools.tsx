import { CHART_TYPES, INDICATORS, useSettings, type ChartType } from '../../state/settingsStore';
import { Sheet } from '../../ui/Sheet';
import { Switch } from '../settings/SettingsView';

/** Iconos propios de cada tipo de gráfico (24 px, trazo 1,5). */
export function ChartTypeIcon({ type, className = 'size-5' }: { type: ChartType; className?: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...p}>
      {type === 'candles' || type === 'heikin' ? (
        <>
          <path d="M8 3v18M16 3v18" />
          <rect x="5.5" y="7" width="5" height="9" rx="1" fill="currentColor" />
          <rect x="13.5" y="5" width="5" height="10" rx="1" fill={type === 'heikin' ? 'none' : 'currentColor'} />
          {type === 'heikin' ? <path d="M3 20c4-3 8-9 18-12" strokeDasharray="2 2" /> : null}
        </>
      ) : type === 'hollow' ? (
        <>
          <path d="M8 3v4M8 16v5M16 3v2M16 15v6" />
          <rect x="5.5" y="7" width="5" height="9" rx="1" />
          <rect x="13.5" y="5" width="5" height="10" rx="1" fill="currentColor" />
        </>
      ) : type === 'bars' ? (
        <>
          <path d="M8 4v16M5 8h3M8 15h3M16 3v15M13 13h3M16 6h3" />
        </>
      ) : type === 'line' ? (
        <path d="M3 17l5-6 4 3 4-7 5 5" />
      ) : (
        <>
          <path d="M3 17l5-6 4 3 4-7 5 5" />
          <path d="M3 17l5-6 4 3 4-7 5 5V21H3Z" fill="currentColor" fillOpacity="0.25" stroke="none" />
        </>
      )}
    </svg>
  );
}

const TYPE_HINT: Partial<Record<ChartType, string>> = {
  heikin: 'Velas suavizadas',
  hollow: 'Subida hueca, bajada rellena',
};

/** Botones de la barra del gráfico: tipo de gráfico, indicadores y lectura y datos. */
export function ChartToolButtons({
  onOpen,
  onStats,
  statsShown = false,
}: {
  onOpen: (which: 'chartType' | 'indicators') => void;
  onStats: () => void;
  /** Panel de estadísticas visible (escritorio ancho): el botón queda marcado. */
  statsShown?: boolean;
}) {
  const chartType = useSettings((s) => s.chartType);
  const indicators = useSettings((s) => s.indicators);
  const active = INDICATORS.filter((i) => i.id !== 'volume' && indicators[i.id]).length;
  const label = CHART_TYPES.find((t) => t.id === chartType)?.label ?? '';
  return (
    <div className="flex shrink-0 items-center gap-1 pr-3">
      <button
        type="button"
        onClick={() => onOpen('chartType')}
        title={`Tipo de gráfico: ${label}`}
        aria-label={`Tipo de gráfico: ${label}`}
        className="grid size-9 place-items-center rounded-lg bg-surface text-muted hover:bg-surface-2 hover:text-text"
      >
        <ChartTypeIcon type={chartType} />
      </button>
      <button
        type="button"
        onClick={() => onOpen('indicators')}
        title="Indicadores (I)"
        aria-label={`Indicadores${active ? `, ${active} activos` : ''}`}
        className="relative flex h-9 items-center gap-1 rounded-lg bg-surface px-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text"
      >
        <span className="font-serif italic" aria-hidden>
          ƒx
        </span>
        {active ? (
          <span className="num grid size-4 place-items-center rounded-full bg-accent text-[10px] text-white">{active}</span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={onStats}
        title="Lectura y datos: qué dicen los indicadores, explicado (S)"
        aria-label="Lectura y datos"
        aria-pressed={statsShown}
        className={`flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium hover:bg-surface-2 hover:text-text ${
          statsShown ? 'bg-surface-2 text-text' : 'bg-surface text-muted'
        }`}
      >
        {/* Bombilla: "entender el gráfico". */}
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 18h6M10 21h4" />
          <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z" />
        </svg>
        <span className="hidden sm:inline">Lectura</span>
      </button>
    </div>
  );
}

export function ChartTypeSheet({ onClose }: { onClose: () => void }) {
  const chartType = useSettings((s) => s.chartType);
  const setChartType = useSettings((s) => s.setChartType);
  return (
    <Sheet title="Tipo de gráfico" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 px-4 pt-1" role="radiogroup" aria-label="Tipo de gráfico">
        {CHART_TYPES.map((t) => {
          const on = t.id === chartType;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setChartType(t.id);
                onClose();
              }}
              className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border px-1 text-center ${
                on ? 'border-accent bg-surface-2 text-text' : 'border-border text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <ChartTypeIcon type={t.id} className="size-6" />
              <span className="text-xs font-medium">{t.label}</span>
              {TYPE_HINT[t.id] ? <span className="text-[10px] leading-tight text-muted">{TYPE_HINT[t.id]}</span> : null}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

export function IndicatorsSheet({ onClose }: { onClose: () => void }) {
  const indicators = useSettings((s) => s.indicators);
  const toggle = useSettings((s) => s.toggleIndicator);
  const groups: { title: string; ids: string[] }[] = [
    { title: 'Sobre el precio', ids: ['volume', 'ema', 'sma', 'bb'] },
    { title: 'En panel inferior', ids: ['rsi', 'macd'] },
  ];
  return (
    <Sheet title="Indicadores" onClose={onClose}>
      <div className="flex flex-col gap-4 px-4 pt-1">
        {groups.map((g) => (
          <section key={g.title}>
            <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{g.title}</h3>
            <ul>
              {INDICATORS.filter((i) => g.ids.includes(i.id)).map((i) => (
                <li key={i.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-border/60 last:border-0">
                  <span className="flex items-center gap-2 text-sm">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: i.id === 'volume' ? 'var(--text-muted)' : `var(--ind-${i.id})` }}
                      aria-hidden
                    />
                    {i.label}
                  </span>
                  <Switch checked={indicators[i.id]} onChange={() => toggle(i.id)} label={i.label} />
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-xs text-muted">Periodos fijos por ahora. Los valores aparecen arriba a la izquierda del gráfico.</p>
      </div>
    </Sheet>
  );
}
