import { useState } from 'react';
import { formatPrice } from '../core/format/price';
import { macdPrecision } from '../core/indicators';
import { useLiveMarket } from '../state/liveMarket';
import { INDICATORS, useSettings, type IndicatorId } from '../state/settingsStore';
import { useToast } from '../ui/toast';

const COLOR: Partial<Record<IndicatorId, string>> = {
  ema: 'var(--ind-ema)',
  sma: 'var(--ind-sma)',
  bb: 'var(--ind-bb)',
  rsi: 'var(--ind-rsi)',
  macd: 'var(--ind-macd)',
};

/** Con más filas que esto, en móvil la leyenda se pliega. */
const COLLAPSE_AT = 3;

/**
 * Leyenda sobre el gráfico (arriba a la izquierda): valores de los indicadores bajo la cruz
 * o de la última vela. Tocar una fila quita ese indicador (con "Deshacer").
 */
export function ChartLegend() {
  const legend = useLiveMarket((s) => s.legend);
  const meta = useLiveMarket((s) => s.meta);
  const chartType = useSettings((s) => s.chartType);
  const indicators = useSettings((s) => s.indicators);
  const toggle = useSettings((s) => s.toggleIndicator);
  const show = useToast((s) => s.show);
  const [open, setOpen] = useState(false);

  const p = meta?.precision ?? 2;
  const fmt = (v: number | undefined, d = p) => (v === undefined ? '—' : formatPrice(v, d));

  const rows: { id: IndicatorId; label: string; value: string }[] = [];
  for (const ind of INDICATORS) {
    if (ind.id === 'volume' || !indicators[ind.id]) continue;
    let value = '—';
    if (legend) {
      if (ind.id === 'ema') value = fmt(legend.ema);
      else if (ind.id === 'sma') value = fmt(legend.sma);
      else if (ind.id === 'bb') value = `${fmt(legend.bb?.upper)} · ${fmt(legend.bb?.mid)} · ${fmt(legend.bb?.lower)}`;
      else if (ind.id === 'rsi') value = fmt(legend.rsi, 2);
      else if (ind.id === 'macd')
        value = `${fmt(legend.macd?.macd, macdPrecision(p))} · ${fmt(legend.macd?.signal, macdPrecision(p))} · ${fmt(legend.macd?.hist, macdPrecision(p))}`;
    }
    rows.push({ id: ind.id, label: ind.short, value });
  }

  if (!rows.length && chartType !== 'heikin') return null;

  const collapsible = rows.length >= COLLAPSE_AT;

  return (
    <div className="pointer-events-none absolute top-2 left-2 z-10 flex max-w-[calc(100%-5rem)] flex-col items-start gap-0.5 text-xs">
      {chartType === 'heikin' ? (
        <span
          className="rounded bg-surface/80 px-1.5 py-0.5 font-medium text-muted backdrop-blur"
          title="Heikin-Ashi: velas suavizadas; su apertura/máximo/mínimo/cierre no son los reales"
        >
          HA · velas suavizadas
        </span>
      ) : null}

      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="pointer-events-auto flex min-h-7 items-center gap-1 rounded bg-surface/80 px-1.5 font-medium text-muted backdrop-blur md:hidden"
        >
          Indicadores · {rows.length} <span aria-hidden>{open ? '▴' : '▾'}</span>
        </button>
      ) : null}

      <ul className={`flex flex-col items-start gap-0.5 ${collapsible && !open ? 'hidden md:flex' : ''}`}>
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => {
                toggle(r.id);
                show(`${r.label} quitado`, { label: 'Deshacer', run: () => toggle(r.id) });
              }}
              title={`Quitar ${r.label}`}
              className="pointer-events-auto flex min-h-6 items-center gap-1.5 rounded bg-surface/70 px-1.5 text-left backdrop-blur hover:bg-surface"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ background: COLOR[r.id] }} aria-hidden />
              <span className="text-muted">{r.label}</span>
              <span className="num truncate">{r.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
