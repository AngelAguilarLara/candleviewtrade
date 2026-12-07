import { useEffect, useRef } from 'react';
import { useLiveMarket } from '../../state/liveMarket';
import { marketId } from '../../state/watchlistStore';
import { usePriceFlash } from '../../ui/hooks';
import { StarButton } from '../watchlist/StarButton';
import { ShareButton } from '../share/ShareButton';
import { AlertsButton } from '../alerts/AlertsButton';
import { formatPercent, formatPrice, formatPriceCompact, formatVolume } from '../../core/format/price';
import { formatCandleTime } from '../../core/format/date';
import { isDailyOrMore, timeframeText, type Timeframe } from '../../core/types';
import { StatusPill } from './StatusPill';
import { kindOfExchange } from '../../core/market';
import { marketDescription } from '../../core/marketNames';
import { HelpLabel } from '../help/HelpLabel';
import { change24h } from '../../core/stats';
import { boardKey, useBoardEntry } from '../../state/marketBoard';

function Arrow({ up }: { up: boolean }) {
  return <span aria-hidden>{up ? '▲' : '▼'}</span>;
}

/** Cabecera: símbolo, fuente, precio grande con destello, cambio 24 h y tira OHLC al usar la cruz. */
export function PriceHeader({
  exchange,
  symbol,
  timeframe,
  onOpenSearch,
  onOpenAlerts,
  onOpenSettings,
}: {
  exchange: string;
  symbol: string;
  timeframe: Timeframe;
  onOpenSearch: () => void;
  onOpenAlerts: () => void;
  /** Solo en escritorio (en móvil, Ajustes es una pestaña). */
  onOpenSettings?: () => void;
}) {
  const crypto = exchange === 'BINANCE';
  // Con la bolsa cerrada (p. ej. en fin de semana) el cambio es el de la última sesión, no "de hoy".
  const closed = useLiveMarket((s) => s.status === 'closed');
  const meta = useLiveMarket((s) => s.meta);
  const liveTicker = useLiveMarket((s) => s.ticker);
  // Sin conexión el gráfico no trae ticker: de respaldo, el guardado de la watchlist (si es favorito).
  const saved = useBoardEntry(boardKey(exchange, symbol));
  const ticker = liveTicker ?? saved.ticker;
  const last = useLiveMarket((s) => s.last);
  const hover = useLiveMarket((s) => s.hover);
  const source = useLiveMarket((s) => s.source);

  const precision = meta?.precision ?? 2;
  const price = last?.close ?? ticker?.last ?? null;

  // ¿Se enseñan datos guardados? (velas de la caché, o ticker guardado de la watchlist de respaldo)
  const dataAt = useLiveMarket((s) => s.dataAt);
  const savedFallback = !liveTicker && saved.ticker !== null && saved.savedAt !== null;
  const stale = dataAt !== null || savedFallback;
  // Destello cuando cambia el precio (como mucho ~2 por segundo); nunca sobre datos guardados.
  const flash = usePriceFlash(price, { armed: !stale });

  // Con el ticker guardado, el % sale de ÉL solo: mezclar su apertura con el precio de otras velas
  // (guardadas en otro momento, o ya vivas) daría un % inventado.
  const ch = savedFallback ? change24h(saved.ticker!.last, saved.ticker!.open) : change24h(price, ticker?.open);
  const change = ch?.abs ?? null;
  const changePct = ch?.pct ?? null;
  const up = (change ?? 0) >= 0;

  // Acciones: solo el código (AAPL); cripto y divisas: el par.
  const pair = exchange === 'US' ? symbol : meta && meta.symbol === symbol ? `${meta.base}/${meta.quote}` : symbol;

  const kind = kindOfExchange(exchange);
  const desc =
    kind === 'crypto'
      ? meta && meta.symbol === symbol
        ? marketDescription('crypto', meta.base, meta.quote)
        : { name: null, priceIn: null, quoteIsDigitalDollar: false }
      : kind === 'fx'
        ? marketDescription('fx', symbol.split('/')[0] ?? '', symbol.split('/')[1] ?? '')
        : marketDescription('us', symbol, '');

  // Título de la pestaña con el precio: como mucho una vez por segundo, pero SIN atascarse cuando el
  // precio cambia más a menudo (antes cada cambio reiniciaba la espera y el título no se actualizaba nunca).
  const titleAt = useRef(0);
  useEffect(() => {
    const write = () => {
      titleAt.current = Date.now();
      if (price === null) document.title = 'CandleViewTrade';
      else {
        const pctTxt = changePct !== null ? ` ${changePct >= 0 ? '▲' : '▼'} ${formatPercent(changePct)}` : '';
        document.title = `${meta?.base ?? symbol} ${formatPriceCompact(price, precision)}${pctTxt} · CandleViewTrade`;
      }
    };
    const wait = 1000 - (Date.now() - titleAt.current);
    const id = setTimeout(write, Math.max(0, wait));
    return () => clearTimeout(id);
  }, [price, changePct, meta, symbol, precision]);

  return (
    <header className="flex flex-col gap-1 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <div className="flex items-center justify-between gap-3">
        <div className="-ml-2 flex max-w-[76%] min-w-0 shrink-0 items-center">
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
          <StarButton symbol={marketId(exchange, symbol)} label={pair} focusable />
          <ShareButton
            text={{
              title: desc.name ? `${pair} · ${desc.name}` : pair,
              price: price !== null ? formatPriceCompact(price, precision) : '—',
              change: changePct !== null ? formatPercent(changePct) : null,
              up,
              subtitle: `Velas de ${timeframeText(timeframe)}`,
              source,
            }}
          />
          <AlertsButton market={marketId(exchange, symbol)} onOpen={onOpenAlerts} />
          {source ? <span className="hidden truncate text-xs text-muted sm:inline">{source}</span> : null}
        </div>
        <div className="flex min-w-0 items-center gap-1">
          <StatusPill />
          {onOpenSettings ? (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Ajustes (,)"
              aria-label="Ajustes"
              className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-text"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2.5v3M12 18.5v3M4.2 6.2l2.1 2.1M17.7 15.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 17.8l2.1-2.1M17.7 8.3l2.1-2.1" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
        </div>
      </div>

      {desc.name || desc.priceIn ? (
        // Qué se está mirando, en palabras (quien empieza no sabe qué es "BTC/USDT").
        <p className="-mt-1 truncate text-xs text-muted">
          {desc.name}
          {desc.name && desc.priceIn ? ' · precio ' : desc.priceIn ? 'Precio ' : null}
          {desc.quoteIsDigitalDollar ? (
            <HelpLabel id="usdt" className="text-muted">
              {desc.priceIn}
            </HelpLabel>
          ) : (
            desc.priceIn
          )}
        </p>
      ) : null}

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
          <span className={`num pb-1.5 text-sm font-medium ${stale ? 'text-muted' : up ? 'text-up' : 'text-down'}`}>
            <Arrow up={up} /> {formatPrice(Math.abs(change), precision)} ({formatPercent(changePct)})
            <HelpLabel id="cambio" className="ml-1.5 font-normal text-muted">
              {crypto ? '24 h' : closed ? 'última sesión' : 'hoy'}
            </HelpLabel>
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
        {item('Abrió', formatPrice(c.open, precision))}
        {item('Máx', formatPrice(c.high, precision))}
        {item('Mín', formatPrice(c.low, precision))}
        {/* La vela en curso aún no ha cerrado: su último precio es el de ahora. */}
        {item(last && c.time === last.time ? 'Ahora' : 'Cerró', formatPrice(c.close, precision))}
        {item('Vol', formatVolume(c.volume))}
      </div>
    );
  }
}
