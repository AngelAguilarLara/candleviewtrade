import { useEffect, useRef, useState } from 'react';
import { useLiveMarket } from '../../state/liveMarket';
import { formatPercent, formatPrice, formatPriceCompact, formatVolume } from '../../core/format/price';
import { formatCandleTime } from '../../core/format/date';
import { isDailyOrMore, type Timeframe } from '../../core/types';
import { StatusPill } from './StatusPill';

function Arrow({ up }: { up: boolean }) {
  return <span aria-hidden>{up ? '▲' : '▼'}</span>;
}

/** Cabecera: símbolo, fuente, precio grande con destello, cambio 24 h y tira OHLC al usar la cruz. */
export function PriceHeader({ timeframe }: { timeframe: Timeframe }) {
  const meta = useLiveMarket((s) => s.meta);
  const ticker = useLiveMarket((s) => s.ticker);
  const last = useLiveMarket((s) => s.last);
  const hover = useLiveMarket((s) => s.hover);
  const source = useLiveMarket((s) => s.source);

  const precision = meta?.precision ?? 2;
  const price = last?.close ?? ticker?.last ?? null;

  // Destello cuando cambia el precio (como mucho ~2 por segundo).
  const prev = useRef<number | null>(null);
  const lastFlash = useRef(0);
  const [flash, setFlash] = useState<{ dir: 'up' | 'down'; key: number } | null>(null);
  useEffect(() => {
    if (price === null) return;
    const p = prev.current;
    prev.current = price;
    if (p === null || p === price) return;
    const now = performance.now();
    if (now - lastFlash.current < 500) return;
    lastFlash.current = now;
    setFlash({ dir: price > p ? 'up' : 'down', key: now });
  }, [price]);

  const change = ticker && price !== null ? price - ticker.open : null;
  const changePct = ticker && change !== null && ticker.open ? change / ticker.open : null;
  const up = (change ?? 0) >= 0;

  const pair = meta ? `${meta.base}/${meta.quote}` : '—';

  return (
    <header className="flex flex-col gap-1 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <h1 className="truncate text-base font-semibold tracking-tight">{pair}</h1>
          {source ? <span className="truncate text-xs text-muted">{source}</span> : null}
        </div>
        <StatusPill />
      </div>

      <div className="flex min-h-[3.25rem] flex-wrap items-end gap-x-3 gap-y-0.5">
        {price === null ? (
          <div className="skeleton h-9 w-44 rounded-md" aria-label="Cargando precio" />
        ) : (
          <span
            key={flash?.key}
            className={`num -mx-1 rounded-md px-1 text-[2rem] leading-tight font-semibold tracking-tight sm:text-[2.25rem] ${
              flash ? (flash.dir === 'up' ? 'flash-up' : 'flash-down') : ''
            }`}
          >
            {formatPriceCompact(price, precision)}
          </span>
        )}

        {hover ? (
          renderOhlc()
        ) : change !== null && changePct !== null ? (
          <span className={`num pb-1.5 text-sm font-medium ${up ? 'text-up' : 'text-down'}`}>
            <Arrow up={up} /> {formatPrice(Math.abs(change), precision)} ({formatPercent(changePct)})
            <span className="ml-1.5 font-normal text-muted">24 h</span>
          </span>
        ) : null}
      </div>
    </header>
  );

  function renderOhlc() {
    const c = hover!;
    const cUp = c.close >= c.open;
    const cls = cUp ? 'text-up' : 'text-down';
    const item = (label: string, v: string) => (
      <span className="whitespace-nowrap">
        <span className="text-muted">{label}</span> <span className={cls}>{v}</span>
      </span>
    );
    return (
      <div className="num flex flex-wrap items-baseline gap-x-2.5 pb-1.5 text-xs">
        <span className="text-muted">{formatCandleTime(c.time, isDailyOrMore(timeframe))}</span>
        {item('Ap', formatPrice(c.open, precision))}
        {item('Máx', formatPrice(c.high, precision))}
        {item('Mín', formatPrice(c.low, precision))}
        {item('Cie', formatPrice(c.close, precision))}
        {item('Vol', formatVolume(c.volume))}
      </div>
    );
  }
}
