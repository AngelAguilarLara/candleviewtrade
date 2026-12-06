import { lazy, Suspense, useEffect, useState } from 'react';
import { formatDataTime } from '../../core/format/date';
import { formatPercent, formatPriceCompact, formatVolume } from '../../core/format/price';
import { candleCloseAt, formatCountdown, rangePosition, vwapDiff } from '../../core/stats';
import { timeframeSeconds, type Ticker24h, type Timeframe } from '../../core/types';
import { useLiveMarket } from '../../state/liveMarket';
import { boardKey, useBoardEntry } from '../../state/marketBoard';
import { usCandleCloseAt } from '../../core/marketHours';
import type { GlossaryId } from '../../core/glossary';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';
import { MarketReading } from '../reading/MarketReading';
import { useOpen7d } from '../../data/binance/weekChange';
import { upcomingEvents } from '../../core/centralBanks';

// Noticias y calendario: secundarios, se descargan al abrir el panel o la hoja.
const NewsSection = lazy(() => import('../news/NewsSection').then((m) => ({ default: m.NewsSection })));
const EventsSection = lazy(() => import('../events/EventsSection').then((m) => ({ default: m.EventsSection })));

/**
 * Estadísticas de las últimas 24 h del mercado abierto (panel derecho en escritorio ancho u hoja).
 * No repite lo que ya está en la cabecera (precio, cambio, OHLC bajo la cruz).
 * Cada grupo se suscribe solo a lo que usa: `last` cambia muchas veces por segundo.
 */

/** Ticker a mostrar: el del gráfico en vivo o, si no hay, el guardado de la watchlist (solo favoritos). */
interface StatsTicker {
  ticker: Ticker24h | null;
  savedAt: number | null;
  stale: boolean;
  /** El ticker es el guardado de la watchlist: los cálculos usan SU precio, no el de las velas. */
  fromSaved: boolean;
}

function useStatsTicker(symbol: string): StatsTicker {
  const live = useLiveMarket((s) => s.ticker);
  const status = useLiveMarket((s) => s.status);
  const dataAt = useLiveMarket((s) => s.dataAt);
  const board = useBoardEntry(symbol);
  // Consultado cada minuto (bolsa) o mercado cerrado: datos válidos, no "viejos".
  const stale = !(status === 'live' || status === 'delayed' || status === 'closed') || dataAt !== null;
  if (live) return { ticker: live, savedAt: stale ? dataAt : null, stale, fromSaved: false };
  if (board.ticker) {
    const fromSaved = board.savedAt !== null;
    return { ticker: board.ticker, savedAt: board.savedAt, stale: stale || fromSaved, fromSaved };
  }
  return { ticker: null, savedAt: null, stale, fromSaved: false };
}

/** Precio para los cálculos: el de las velas en vivo, o el del propio ticker si es el guardado. */
function useCalcPrice(ticker: Ticker24h | null, fromSaved: boolean): number | null {
  const livePrice = useLiveMarket((s) => s.last?.close ?? null);
  return fromSaved ? (ticker?.last ?? null) : (livePrice ?? ticker?.last ?? null);
}

function usePrecision() {
  return useLiveMarket((s) => s.meta?.precision ?? 2);
}

export function StatsContent({ exchange, symbol, timeframe }: { exchange: string; symbol: string; timeframe: Timeframe }) {
  const crypto = exchange === 'BINANCE';
  const { ticker, savedAt, stale, fromSaved } = useStatsTicker(boardKey(exchange, symbol));
  return (
    <div className="flex flex-col gap-6 px-4 pt-1 pb-4">
      <SectionIndex />
      <MarketReading timeframe={timeframe} />
      <div id="stats-data" className={`flex scroll-mt-2 flex-col gap-5 transition-opacity ${stale ? 'opacity-70' : ''}`}>
      <h3 className="-mb-2 text-sm font-semibold tracking-tight">{crypto ? 'Datos de las últimas 24 h' : 'Datos de hoy'}</h3>
      {stale ? (
        <p className="flex items-center gap-1.5 text-xs text-muted" role="status">
          <span className="size-1.5 rounded-full bg-muted" aria-hidden />
          {savedAt !== null ? `Sin datos en vivo · datos de ${formatDataTime(savedAt)}` : 'Sin datos en vivo'}
        </p>
      ) : null}
      <RangeGroup ticker={ticker} fromSaved={fromSaved} crypto={crypto} />
      {crypto ? <WeekGroup symbol={symbol} ticker={ticker} fromSaved={fromSaved} stale={stale} /> : null}
      {crypto ? <ActivityGroup ticker={ticker} fromSaved={fromSaved} /> : <DayGroup ticker={ticker} stock={exchange === 'US'} />}
      <CandleGroup timeframe={timeframe} stale={stale} exchange={exchange} />
      </div>
      <Suspense fallback={null}>
        <div id="stats-events" className="scroll-mt-2 empty:hidden">
          <EventsSection />
        </div>
        <div id="stats-news" className="scroll-mt-2">
          <NewsSection exchange={exchange} symbol={symbol} />
        </div>
      </Suspense>
    </div>
  );
}

/** Índice para saltar a cada parte (la hoja ocupa varias pantallas en el móvil). */
const INDEX: { id: string; label: string }[] = [
  { id: 'reading-title', label: 'Lectura' },
  { id: 'stats-data', label: 'Datos' },
  { id: 'stats-events', label: 'Anuncios' },
  { id: 'stats-news', label: 'Noticias' },
];

function SectionIndex() {
  // Sin fechas de bancos centrales la sección no se pinta: tampoco su botón.
  const items = upcomingEvents().length ? INDEX : INDEX.filter((x) => x.id !== 'stats-events');
  return (
    <nav aria-label="Partes de esta sección" className="-mx-1 flex flex-wrap gap-1.5">
      {items.map((x) => (
        <button
          key={x.id}
          type="button"
          onClick={() => {
            const el = document.getElementById(x.id);
            if (!el) return;
            // El contenedor que hace scroll (hoja o panel).
            let sc: HTMLElement | null = el.parentElement;
            while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
            if (!sc) return;
            // Salto directo (sin animación): fiable en todos los navegadores y sin mareos.
            sc.scrollTop = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 8;
          }}
          className="min-h-9 rounded-full border border-border px-3 text-xs font-medium text-muted hover:bg-surface-2 hover:text-text"
        >
          {x.label}
        </button>
      ))}
    </nav>
  );
}

/**
 * Franja de una línea bajo las temporalidades (pantallas sin panel fijo): máximo, mínimo y volumen
 * de un vistazo; al tocarla se abre "Lectura y datos" con todo explicado.
 */
export function StatsStrip({ exchange, symbol, onOpen }: { exchange: string; symbol: string; onOpen: () => void }) {
  const crypto = exchange === 'BINANCE';
  const { ticker, stale, savedAt } = useStatsTicker(boardKey(exchange, symbol));
  const precision = usePrecision();
  const quote = useLiveMarket((s) => s.meta?.quote ?? '');
  const span = crypto ? '24 h' : 'hoy';
  const vol = crypto ? ticker?.quoteVolume : exchange === 'US' ? ticker?.volume : undefined;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`num flex min-h-10 w-full items-center gap-2.5 overflow-hidden px-4 text-left text-xs whitespace-nowrap hover:bg-surface ${stale ? 'opacity-70' : ''}`}
    >
      <span className="sr-only">Abrir lectura y datos: </span>
      {ticker ? (
        <>
          {stale ? (
            <span className="flex shrink-0 items-center gap-1 text-muted">
              <span className="size-1.5 rounded-full bg-muted" aria-hidden />
              {savedAt !== null ? `De ${formatDataTime(savedAt)}` : <span className="sr-only">Sin datos en vivo</span>}
            </span>
          ) : null}
          <span>
            <span className="text-muted">Máx {span}</span> {formatPriceCompact(ticker.high, precision)}
          </span>
          <span>
            <span className="text-muted">Mín {span}</span> {formatPriceCompact(ticker.low, precision)}
          </span>
          {vol !== undefined ? (
            <span className="min-w-0 truncate">
              <span className="text-muted">Vol</span> {formatVolume(vol)}
              {crypto && quote ? <span className="text-muted"> {quote}</span> : null}
              {exchange === 'US' ? <span className="text-muted"> acciones</span> : null}
            </span>
          ) : null}
        </>
      ) : (
        <span className="text-muted">Lectura y datos</span>
      )}
      {/* Que se vea que lleva a la lectura explicada, no solo a más cifras. */}
      <span className="ml-auto flex shrink-0 items-center gap-0.5 font-medium text-accent" aria-hidden>
        {ticker ? 'Ver lectura' : null}
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}

function Group({ title, help: entry, children }: { title: string; help?: GlossaryId; children: React.ReactNode }) {
  const help = useHelp();
  return (
    <section aria-label={title}>
      <div className="mb-2 flex items-center gap-1">
        <h4 className="text-[11px] font-semibold tracking-wider text-muted uppercase">{title}</h4>
        {entry ? <HelpButton {...help} entry={entry} /> : null}
      </div>
      {entry ? <HelpText {...help} entry={entry} className="mb-2" /> : null}
      {children}
    </section>
  );
}

/** Fila de dato. `help`: "?" que despliega la explicación del glosario debajo (también en táctil). */
function Row({ label, value, hint, help: entry }: { label: string; value: React.ReactNode; hint?: string; help?: GlossaryId }) {
  const help = useHelp();
  return (
    <div className="flex min-h-7 flex-wrap items-baseline justify-between gap-x-3" title={hint}>
      <dt className="flex items-center gap-1 text-xs text-muted">
        {label}
        {entry ? <HelpButton {...help} entry={entry} /> : null}
      </dt>
      <dd className="num text-right text-[13px] font-medium">{value}</dd>
      {entry ? (
        <dd className="basis-full">
          <HelpText {...help} entry={entry} className="my-1" />
        </dd>
      ) : null}
    </div>
  );
}

const dash = <span className="text-muted">—</span>;

function RangeGroup({ ticker, fromSaved, crypto }: { ticker: Ticker24h | null; fromSaved: boolean; crypto: boolean }) {
  const precision = usePrecision();
  const price = useCalcPrice(ticker, fromSaved);
  const title = crypto ? 'Rango 24 h' : 'Rango de hoy';
  const span = crypto ? 'de las últimas 24 horas' : 'de hoy';
  const waiting = useLiveMarket((s) => s.status === 'connecting' || s.status === 'reconnecting');
  if (!ticker || price === null) {
    return (
      <Group title={title} help="rango">
        {/* Esqueleto solo mientras se espera algo; si no va a llegar (mercado cerrado, sin datos), "—". */}
        {waiting ? <div className="skeleton h-12 rounded-lg" /> : <p className="text-sm text-muted">—</p>}
      </Group>
    );
  }
  const pos = rangePosition(price, ticker.low, ticker.high);
  const pct = Math.round(pos * 100);
  return (
    <Group title={title} help="rango">
      <div
        className="relative mt-1 h-1.5 rounded-full bg-surface-2"
        role="img"
        aria-label={`Precio al ${pct} % entre el mínimo y el máximo ${span}`}
      >
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent/35" style={{ width: `${pct}%` }} />
        <div
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-accent"
          style={{ left: `${pct}%` }}
        />
      </div>
      <dl className="mt-2.5">
        <Row label="Mínimo" value={formatPriceCompact(ticker.low, precision)} help="maximo-minimo" />
        <Row label="Máximo" value={formatPriceCompact(ticker.high, precision)} />
        <Row label="Posición" value={`${pct} %`} hint={`0 % = en el mínimo ${span}, 100 % = en el máximo`} />
      </dl>
    </Group>
  );
}

/**
 * Cambio frente al precio de hace 7 días (ventana deslizante de Binance). Solo con datos en vivo:
 * comparar un precio guardado con la apertura de ahora daría un porcentaje falso.
 */
function WeekGroup({ symbol, ticker, fromSaved, stale }: { symbol: string; ticker: Ticker24h | null; fromSaved: boolean; stale: boolean }) {
  const price = useCalcPrice(ticker, fromSaved);
  const live = !stale && !fromSaved;
  const open = useOpen7d(live ? symbol : null);
  const pct = live && price !== null && open !== null && open > 0 ? price / open - 1 : null;
  return (
    <Group title="Más plazo" help="cambio">
      <dl>
        <Row
          label="Cambio en 7 días"
          hint="Diferencia entre el precio actual y el de hace exactamente 7 días"
          value={
            pct === null ? (
              dash
            ) : (
              <span className={pct >= 0 ? 'text-up' : 'text-down'}>
                <span aria-hidden>{pct >= 0 ? '▲' : '▼'}</span> {formatPercent(pct)}
              </span>
            )
          }
        />
      </dl>
    </Group>
  );
}

/** Bolsa y divisas: lo que se sabe del día (el resto de datos del plan gratuito no existe). */
function DayGroup({ ticker, stock }: { ticker: Ticker24h | null; stock: boolean }) {
  const precision = usePrecision();
  return (
    <Group title="Hoy">
      <dl>
        <Row
          label="Cierre anterior"
          help="cierre-anterior"
          hint="Precio al que terminó la sesión anterior: el cambio de «hoy» se mide desde aquí"
          value={ticker ? formatPriceCompact(ticker.open, precision) : dash}
        />
        {stock && ticker?.volume !== undefined ? (
          <Row label="Volumen (títulos)" help="volumen" hint="Cuántas acciones han cambiado de manos hoy" value={formatVolume(ticker.volume)} />
        ) : null}
      </dl>
    </Group>
  );
}

function ActivityGroup({ ticker, fromSaved }: { ticker: Ticker24h | null; fromSaved: boolean }) {
  const precision = usePrecision();
  const base = useLiveMarket((s) => s.meta?.base ?? '');
  const quote = useLiveMarket((s) => s.meta?.quote ?? '');
  const price = useCalcPrice(ticker, fromSaved);
  const diff = vwapDiff(price, ticker?.vwap);
  return (
    <Group title="Actividad 24 h">
      <dl>
        <Row label={`Volumen${base ? ` (${base})` : ''}`} help="volumen" value={ticker?.volume !== undefined ? formatVolume(ticker.volume) : dash} />
        <Row label={`Volumen${quote ? ` (${quote})` : ''}`} value={ticker?.quoteVolume !== undefined ? formatVolume(ticker.quoteVolume) : dash} />
        <Row label="Operaciones" help="operaciones" value={ticker?.count !== undefined ? formatVolume(ticker.count) : dash} />
        <Row
          label="Precio medio"
          help="precio-medio"
          hint="Precio medio ponderado por volumen de las últimas 24 h"
          value={
            ticker?.vwap !== undefined ? (
              <>
                {formatPriceCompact(ticker.vwap, precision)}
                {diff !== null ? (
                  <span className="ml-1.5 text-xs font-normal text-muted" aria-label={`precio actual ${formatPercent(diff)} frente al medio`}>
                    ({formatPercent(diff)})
                  </span>
                ) : null}
              </>
            ) : (
              dash
            )
          }
        />
      </dl>
    </Group>
  );
}

function CandleGroup({ timeframe, stale, exchange }: { timeframe: Timeframe; stale: boolean; exchange: string }) {
  const volume = useLiveMarket((s) => s.last?.volume ?? null);
  const base = useLiveMarket((s) => s.meta?.base ?? '');
  const hasVolume = useLiveMarket((s) => s.meta?.hasVolume !== false);
  const closed = useLiveMarket((s) => s.status === 'closed');
  return (
    <Group title="Vela actual" help="vela">
      <dl>
        <Row
          label="Cierra en"
          value={stale || closed ? dash : <Countdown timeframe={timeframe} us={exchange === 'US'} />}
          hint={closed ? 'Mercado cerrado: la vela no avanza hasta que abra' : 'Tiempo hasta que cierre la vela en curso'}
        />
        {hasVolume ? <Row label={`Volumen${base ? ` (${base})` : ''}`} value={volume !== null ? formatVolume(volume) : dash} /> : null}
      </dl>
    </Group>
  );
}

/** Se repinta solo a sí misma, alineada al cambio de segundo. Bolsa: velas ancladas a la apertura (9:30 NY). */
function Countdown({ timeframe, us = false }: { timeframe: Timeframe; us?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(t);
  }, []);
  const nowSec = now / 1000;
  const interval = timeframeSeconds(timeframe);
  const close = us ? usCandleCloseAt(nowSec, interval) : candleCloseAt(nowSec, interval);
  return <span>{close === null ? '—' : formatCountdown(close - nowSec)}</span>;
}

/** Panel fijo a la derecha (escritorio ancho). */
export function StatsPanel({
  exchange,
  symbol,
  timeframe,
  onCollapse,
}: {
  exchange: string;
  symbol: string;
  timeframe: Timeframe;
  onCollapse: () => void;
}) {
  return (
    <aside id="stats-panel" aria-label="Lectura y datos" className="flex w-[320px] shrink-0 flex-col border-l border-border">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold tracking-tight">Lectura y datos</h2>
          <p className="text-[11px] text-muted">Qué dicen los indicadores, explicado</p>
        </div>
        <button
          type="button"
          onClick={onCollapse}
          aria-expanded="true"
          aria-controls="stats-panel"
          title="Ocultar lectura y datos (S)"
          aria-label="Ocultar lectura y datos"
          className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface hover:text-text"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <StatsContent exchange={exchange} symbol={symbol} timeframe={timeframe} />
      </div>
    </aside>
  );
}
