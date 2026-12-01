import { useEffect } from 'react';
import { useLiveMarket } from '../../state/liveMarket';
import { marketId } from '../../state/watchlistStore';
import { usePriceFlash } from '../../ui/hooks';
import { StarButton } from '../watchlist/StarButton';
import { formatPercent, formatPrice, formatPriceCompact, formatVolume } from '../../core/format/price';
import { formatCandleTime } from '../../core/format/date';
import { isDailyOrMore, type Timeframe } from '../../core/types';
import { StatusPill } from './StatusPill';

function Arrow({ up }: { up: boolean }) {
  return <span aria-hidden>{up ? '▲' : '▼'}</span>;
}

/** Cabecera: símbolo, fuente, precio grande con destello, cambio 24 h y tira OHLC al usar la cruz. */
export function PriceHeader({
  symbol,
  timeframe,
  onOpenSearch,
}: {
  symbol: string;
  timeframe: Timeframe;
  onOpenSearch: () => void;
}) {
  const meta = useLiveMarket((s) => s.meta);
  const ticker = useLiveMarket((s) => s.ticker);
  const last = useLiveMarket((s) => s.last);
  const hover = useLiveMarket((s) => s.hover);
  const source = useLiveMarket((s) => s.source);

  const precision = meta?.precision ?? 2;
  const price = last?.close ?? ticker?.last ?? null;

  // Destello cuando cambia el precio (como mucho ~2 por segundo).
  const flash = usePriceFlash(price);

  const change = ticker && price !== null ? price - ticker.open : null;
  const changePct = ticker && change !== null && ticker.open ? change / ticker.open : null;
  const up = (change ?? 0) >= 0;

  const pair = meta ? `${meta.base}/${meta.quote}` : symbol;

  // Título de la pestaña con el precio (como mucho una vez por segundo).
  useEffect(() => {
    const id = setTimeout(() => {
      if (price === null) document.title = 'CandleViewTrade';
      else {
        const pctTxt = changePct !== null ? ` ${changePct >= 0 ? '▲' : '▼'} ${formatPercent(changePct)}` : '';
        document.title = `${meta?.base ?? symbol} ${formatPriceCompact(price, precision)}${pctTxt} · CandleViewTrade`;
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [price, changePct, meta, symbol, precision]);

  return (
    <header className="flex flex-col gap-1 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="flex items-center justify-between gap-3">
        <div className="-ml-2 flex min-w-0 items-center">
          <button
            type="button"
            data-pair-button
            onClick={onOpenSearch}
            title="Cambiar de mercado (/)"
            className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-2 hover:bg-surface"
          >
            <h1 className="truncate text-base font-semibold tracking-tight">{pair}</h1>
            <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sr-only">Cambiar de mercado</span>
          </button>
          <StarButton symbol={marketId('BINANCE', symbol)} label={pair} focusable />
          {source ? <span className="hidden truncate text-xs text-muted sm:inline">{source}</span> : null}
        </div>
        <StatusPill />
      </div>

      <div className="flex min-h-[3.25rem] flex-wrap items-end gap-x-3 gap-y-0.5">
        {price === null ? (
          <div className="skeleton h-9 w-44 rounded-md" aria-label="Cargando precio" />
        ) : (
          <span
            key={flash.key}
            className={`num -mx-1 rounded-md px-1 text-[2rem] leading-tight font-semibold tracking-tight sm:text-[2.25rem] ${flash.className}`}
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
