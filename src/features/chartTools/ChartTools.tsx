import { HelpButton, HelpText, useHelp } from '../../ui/Help';
import { GLOSSARY_OF_INDICATOR } from '../help/HelpLabel';
import { CHART_TYPES, INDICATORS, useSettings, type ChartType, type IndicatorId } from '../../state/settingsStore';
import { Sheet } from '../../ui/Sheet';
import { Switch } from '../../ui/Switch';
import { useDrawUi } from '../../state/drawingsStore';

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
  const drawing = useDrawUi((s) => s.mode !== null);
  return (
    <div className="flex shrink-0 items-center gap-1 pr-3">
      <button
        type="button"
        onClick={() => onOpen('chartType')}
        title={`Tipo de gráfico: ${label}`}
        aria-label={`Tipo de gráfico: ${label}`}
        className="grid size-10 place-items-center rounded-lg bg-surface sm:size-9 text-muted hover:bg-surface-2 hover:text-text"
      >
        <ChartTypeIcon type={chartType} />
      </button>
      <button
        type="button"
        onClick={() => onOpen('indicators')}
        title="Indicadores (I)"
        aria-label={`Indicadores${active ? `, ${active} activos` : ''}`}
        className="relative flex h-10 items-center gap-1 sm:h-9 rounded-lg bg-surface px-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text"
      >
        {/* Línea ondulada sobre el gráfico: "líneas que se dibujan encima" (antes "ƒx", que no decía nada). */}
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 20h18" />
          <path d="M3 15c3 0 3-7 6-7s3 6 6 6 3-8 6-8" />
        </svg>
        <span className="hidden lg:inline">Indicadores</span>
        {active ? (
          <span className="num grid size-5 place-items-center rounded-full bg-accent-solid text-xs text-white">{active}</span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={() => useDrawUi.getState().setMode(drawing ? null : 'place')}
        title="Líneas: marca techos y suelos o une dos puntos con una línea inclinada"
        aria-label="Líneas: marcar techos y suelos o líneas inclinadas"
        aria-pressed={drawing}
        className={`flex h-10 items-center gap-1.5 rounded-lg px-2 sm:h-9 text-sm font-medium hover:bg-surface-2 hover:text-text ${
          drawing ? 'bg-accent-solid text-white hover:bg-accent-solid hover:text-white' : 'bg-surface text-muted'
        }`}
      >
        {/* Dos líneas horizontales (techo y suelo) con un lápiz. */}
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 6h9M3 18h9" strokeDasharray="2.5 2.5" />
          <path d="M15 17l1-4 5-5a1.4 1.4 0 0 0-2-2l-5 5-1 4z" />
        </svg>
        <span className="hidden lg:inline">Líneas</span>
      </button>
      <button
        type="button"
        onClick={onStats}
        title="Lectura y datos: qué dicen los indicadores, explicado (S)"
        aria-label="Lectura y datos"
        aria-pressed={statsShown}
        // En el móvil no cabe con «Líneas»: allí la franja de datos de debajo ya dice «Ver lectura».
        className={`hidden h-10 items-center gap-1.5 rounded-lg px-2 sm:flex sm:h-9 text-sm font-medium hover:bg-surface-2 hover:text-text ${
          statsShown ? 'bg-surface-2 text-text' : 'bg-surface text-muted'
        }`}
      >
        {/* Bombilla: "entender el gráfico". */}
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 18h6M10 21h4" />
          <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z" />
        </svg>
        {/* En el móvil no cabe junto a las temporalidades: allí la franja de datos de debajo dice "Ver lectura". */}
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
              {TYPE_HINT[t.id] ? <span className="text-xs leading-tight text-muted">{TYPE_HINT[t.id]}</span> : null}
            </button>
          );
        })}
      </div>
      <ChartTypesHelp />
    </Sheet>
  );
}

/** Fila de indicador con su "?" en línea (dentro de la hoja no se apilan diálogos). */
function IndicatorRow({ id, label, on, onToggle }: { id: IndicatorId; label: string; on: boolean; onToggle: () => void }) {
  const help = useHelp();
  return (
    <li className="border-b border-border/60 py-1 last:border-0">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm">
          <span
            className="size-2.5 rounded-full"
            style={{ background: id === 'volume' ? 'var(--text-muted)' : `var(--ind-${id})` }}
            aria-hidden
          />
          {label}
          <HelpButton {...help} entry={GLOSSARY_OF_INDICATOR[id]} />
        </span>
        <Switch checked={on} onChange={onToggle} label={label} />
      </div>
      <HelpText {...help} entry={GLOSSARY_OF_INDICATOR[id]} className="mb-2" />
    </li>
  );
}

/** Ayuda en línea de la hoja de tipos de gráfico. */
function ChartTypesHelp() {
  const help = useHelp();
  return (
    <div className="px-4 pt-3">
      <div className="flex items-center gap-1 text-sm text-muted">
        ¿Qué diferencia hay entre ellos?
        <HelpButton {...help} entry="tipos-grafico" />
      </div>
      <HelpText {...help} entry="tipos-grafico" className="mt-1" />
    </div>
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
                <IndicatorRow key={i.id} id={i.id} label={i.label} on={indicators[i.id]} onToggle={() => toggle(i.id)} />
              ))}
            </ul>
          </section>
        ))}
        <p className="text-xs text-muted">
          Toca «?» para saber qué es cada uno. Los valores aparecen arriba a la izquierda del gráfico.
        </p>
      </div>
    </Sheet>
  );
}
