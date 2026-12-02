import { useEffect, useState } from 'react';
import { formatDataTime } from '../../core/format/date';
import { formatPercent, formatPriceCompact, formatVolume } from '../../core/format/price';
import { candleCloseAt, formatCountdown, rangePosition, vwapDiff } from '../../core/stats';
import { timeframeSeconds, type Ticker24h, type Timeframe } from '../../core/types';
import { useLiveMarket } from '../../state/liveMarket';
import { useBoardEntry } from '../../state/marketBoard';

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
  const stale = status !== 'live' || dataAt !== null;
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

export function StatsContent({ symbol, timeframe }: { symbol: string; timeframe: Timeframe }) {
  const { ticker, savedAt, stale, fromSaved } = useStatsTicker(symbol);
  return (
    <div className={`flex flex-col gap-5 px-4 pt-1 pb-4 transition-opacity ${stale ? 'opacity-70' : ''}`}>
      {stale ? (
        <p className="flex items-center gap-1.5 text-xs text-muted" role="status">
          <span className="size-1.5 rounded-full bg-muted" aria-hidden />
          {savedAt !== null ? `Sin datos en vivo · datos de ${formatDataTime(savedAt)}` : 'Sin datos en vivo'}
        </p>
      ) : null}
      <RangeGroup ticker={ticker} fromSaved={fromSaved} />
      <ActivityGroup ticker={ticker} fromSaved={fromSaved} />
      <CandleGroup timeframe={timeframe} stale={stale} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="flex min-h-7 items-baseline justify-between gap-3" title={hint}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num text-right text-[13px] font-medium">{value}</dd>
    </div>
  );
}

const dash = <span className="text-muted">—</span>;

function RangeGroup({ ticker, fromSaved }: { ticker: Ticker24h | null; fromSaved: boolean }) {
  const precision = usePrecision();
  const price = useCalcPrice(ticker, fromSaved);
  if (!ticker || price === null) {
    return (
      <Group title="Rango 24 h">
        <div className="skeleton h-12 rounded-lg" />
      </Group>
    );
  }
  const pos = rangePosition(price, ticker.low, ticker.high);
  const pct = Math.round(pos * 100);
  return (
    <Group title="Rango 24 h">
      <div
        className="relative mt-1 h-1.5 rounded-full bg-surface-2"
        role="img"
        aria-label={`Precio al ${pct} % entre el mínimo y el máximo de 24 horas`}
      >
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent/35" style={{ width: `${pct}%` }} />
        <div
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-accent"
          style={{ left: `${pct}%` }}
        />
      </div>
      <dl className="mt-2.5">
        <Row label="Mínimo" value={formatPriceCompact(ticker.low, precision)} />
        <Row label="Máximo" value={formatPriceCompact(ticker.high, precision)} />
        <Row label="Posición" value={`${pct} %`} hint="0 % = en el mínimo de 24 h, 100 % = en el máximo" />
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
        <Row label={`Volumen${base ? ` (${base})` : ''}`} value={ticker?.volume !== undefined ? formatVolume(ticker.volume) : dash} />
        <Row label={`Volumen${quote ? ` (${quote})` : ''}`} value={ticker ? formatVolume(ticker.quoteVolume) : dash} />
        <Row label="Operaciones" value={ticker?.count !== undefined ? formatVolume(ticker.count) : dash} />
        <Row
          label="Precio medio"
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

function CandleGroup({ timeframe, stale }: { timeframe: Timeframe; stale: boolean }) {
  const volume = useLiveMarket((s) => s.last?.volume ?? null);
  const base = useLiveMarket((s) => s.meta?.base ?? '');
  return (
    <Group title="Vela actual">
      <dl>
        <Row label="Cierra en" value={stale ? dash : <Countdown timeframe={timeframe} />} hint="Tiempo hasta que cierre la vela en curso" />
        <Row label={`Volumen${base ? ` (${base})` : ''}`} value={volume !== null ? formatVolume(volume) : dash} />
      </dl>
    </Group>
  );
}

/** Se repinta solo a sí misma, alineada al cambio de segundo. */
function Countdown({ timeframe }: { timeframe: Timeframe }) {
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
  return <span>{formatCountdown(candleCloseAt(nowSec, timeframeSeconds(timeframe)) - nowSec)}</span>;
}

/** Panel fijo a la derecha (escritorio ancho). */
export function StatsPanel({ symbol, timeframe, onCollapse }: { symbol: string; timeframe: Timeframe; onCollapse: () => void }) {
  return (
    <aside id="stats-panel" aria-label="Estadísticas" className="flex w-[300px] shrink-0 flex-col border-l border-border">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold tracking-tight">Estadísticas</h2>
          <p className="text-[11px] text-muted">Últimas 24 h (ventana móvil)</p>
        </div>
        <button
          type="button"
          onClick={onCollapse}
          aria-expanded="true"
          aria-controls="stats-panel"
          title="Ocultar estadísticas (S)"
          aria-label="Ocultar estadísticas"
          className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface hover:text-text"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <StatsContent symbol={symbol} timeframe={timeframe} />
      </div>
    </aside>
  );
}
