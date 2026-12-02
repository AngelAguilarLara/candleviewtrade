import { useState } from 'react';
import { formatPrice } from '../core/format/price';
import { macdPrecision } from '../core/indicators';
import { useLiveMarket } from '../state/liveMarket';
import { INDICATORS, useSettings, type IndicatorId } from '../state/settingsStore';
import { openHelp } from '../app/router';
import { GLOSSARY_OF_INDICATOR } from '../features/help/HelpSheet';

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
 * o de la última vela. Tocar una fila explica qué es ese indicador (y desde ahí se puede quitar).
 */
export function ChartLegend() {
  const legend = useLiveMarket((s) => s.legend);
  const meta = useLiveMarket((s) => s.meta);
  const chartType = useSettings((s) => s.chartType);
  const indicators = useSettings((s) => s.indicators);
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
        <button
          type="button"
          onClick={() => openHelp('heikin-ashi')}
          aria-label="¿Qué es Heikin-Ashi?"
          className="pointer-events-auto rounded bg-surface/80 px-1.5 py-0.5 font-medium text-muted underline decoration-dotted underline-offset-2 backdrop-blur"
        >
          HA · velas suavizadas
        </button>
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
              onClick={() => openHelp(GLOSSARY_OF_INDICATOR[r.id])}
              aria-label={`${r.label}: ${r.value}. ¿Qué es?`}
              className="pointer-events-auto flex min-h-6 items-center gap-1.5 rounded bg-surface/70 px-1.5 text-left backdrop-blur hover:bg-surface"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ background: COLOR[r.id] }} aria-hidden />
              <span className="text-muted underline decoration-dotted underline-offset-2">{r.label}</span>
              <span className="num truncate">{r.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
