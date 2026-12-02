import { CHART_TYPES, INDICATORS, useSettings, type ChartType } from '../../state/settingsStore';
import { Sheet } from '../../ui/Sheet';
import { Switch } from '../settings/SettingsView';
import { HelpLabel } from '../help/Help';
import { openHelp } from '../../app/router';
import type { GlossaryId } from '../../core/glossary';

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

/** Botones de la barra del gráfico: tipo de gráfico, indicadores y estadísticas. */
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
        title="Estadísticas 24 h (S)"
        aria-label="Estadísticas 24 h"
        aria-pressed={statsShown}
        className={`grid size-9 place-items-center rounded-lg hover:bg-surface-2 hover:text-text ${
          statsShown ? 'bg-surface-2 text-text' : 'bg-surface text-muted'
        }`}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
          <path d="M4 20h16" />
          <path d="M7 16v-5M12 16V6M17 16v-8" strokeWidth="2.2" />
        </svg>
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
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 text-sm">
        {(['tipos', 'heikin', 'huecas'] as GlossaryId[]).map((id) => (
          <button key={id} type="button" onClick={() => openHelp(id)} className="min-h-9 text-accent hover:underline">
            {id === 'tipos' ? '¿Qué diferencia hay entre los tipos?' : id === 'heikin' ? '¿Qué es Heikin-Ashi?' : '¿Para qué sirven las velas huecas?'}
          </button>
        ))}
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
                    <HelpLabel id={i.id === 'volume' ? 'volumen' : i.id}>{i.label}</HelpLabel>
                  </span>
                  <Switch checked={indicators[i.id]} onChange={() => toggle(i.id)} label={i.label} />
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-xs text-muted">Toca el nombre de cada indicador para saber qué es y cómo leerlo. Los valores aparecen arriba a la izquierda del gráfico.</p>
      </div>
    </Sheet>
  );
}
