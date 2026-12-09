import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { setActiveChart } from './activeChart';
import type { Candle, Timeframe } from '../core/types';
import { kindOfExchange } from '../core/market';
import { BinanceFeed } from '../data/binance/feed';
import { applyExternalTicker, getSymbolMeta, noteFullTicker } from '../data/markets';
import type { StockFeedHandlers } from '../data/stocks/stockFeed';
import { useKeys } from '../state/keysStore';
import { loadFinnhubLive, loadStockFeed } from '../data/stocks/load';
import { marketId } from '../state/watchlistStore';
import { MAX_CANDLES, seriesKey, writeSeries } from '../data/cache/db';
import { liveMarket, useLiveMarket } from '../state/liveMarket';
import { THEME_EVENT } from '../app/theme';
import { openOverlay } from '../app/router';
import { useSettings } from '../state/settingsStore';
import { TIMEFRAMES } from '../core/types';
import { ChartLegend } from './ChartLegend';
import { ChartController, type ChartTap } from './chartController';
import { DrawingLayer } from '../features/drawings/DrawingLayer';
import { candleEndsAt, closedCandles, untilProvisional } from '../core/candleClosed';
import { readSignals, signalsKey } from '../core/signals';
import { timeframeSeconds } from '../core/types';

// Bolsa/divisas: la tarjeta de la clave y el feed se descargan solo al abrir un mercado que no es cripto.
const ConnectKeyCard = lazy(() =>
  import('../features/keys/ConnectKeyCard').then((m) => ({ default: m.ConnectKeyCard })),
);

/** Lo que el gráfico necesita de un feed (Binance o bolsa). */
interface ChartFeed {
  loadOlder(beforeUtc: number): Promise<Candle[]>;
  readonly hostId: string | null;
  stop(): void;
}

interface Props {
  /** BINANCE, US o FX. */
  exchange: string;
  symbol: string;
  timeframe: Timeframe;
  /** false cuando el gráfico está oculto (pestaña Mercados en móvil): no pinta, pero sigue en vivo. */
  active?: boolean;
}

/** Gráfico conectado al mercado en vivo. Se crea una sola vez y cambia de símbolo sin desmontarse. */
export function ChartView({ exchange, symbol, timeframe, active = true }: Props) {
  const kind = kindOfExchange(exchange) ?? 'crypto';
  const tdKey = useKeys((s) => s.twelveData);
  const fhKey = useKeys((s) => s.finnhub);
  // Bolsa y divisas necesitan la clave gratuita del usuario: sin ella, la tarjeta para conectarla.
  const needsKey = kind !== 'crypto' && !tdKey;
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<ChartController | null>(null);
  const feedRef = useRef<ChartFeed | null>(null);
  /** Lo pone el feed actual: recibe el final de la serie para la lectura de indicadores. */
  const tailRef = useRef<((tail: readonly Candle[]) => void) | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [away, setAway] = useState(false);
  const [retry, setRetry] = useState(0);
  /** El gráfico, cuando ya existe (las líneas del usuario se conectan a él). */
  const [chart, setChart] = useState<ChartController | null>(null);
  /** Lo pone DrawingLayer: qué hacer con un toque en el gráfico. */
  const tapRef = useRef<((tap: ChartTap) => void) | null>(null);
  const viewMovedRef = useRef<(() => void) | null>(null);

  // El gráfico se crea una vez.
  useEffect(() => {
    const ctrl = new ChartController(containerRef.current!, {
      onHover: (c) => liveMarket.set({ hover: c }),
      onLegend: (legend) => liveMarket.set({ legend }),
      onScrolledAway: setAway,
      onTail: (tail) => tailRef.current?.(tail),
      onTap: (tap) => tapRef.current?.(tap),
      onViewMoved: () => viewMovedRef.current?.(),
      onNeedOlder: (before, gen) => {
        const feed = feedRef.current;
        if (!feed) return ctrl.olderFailed(gen);
        setLoadingOlder(true);
        feed
          .loadOlder(before)
          .then((older) => ctrl.prependHistory(older, gen))
          .catch((err: unknown) => {
            // TdError de Twelve Data (sin importarlo aquí: va en su propio trozo de código).
            // Solo se reintentan los fallos pasajeros (red, límite por minuto); el resto gastaría consultas.
            const e = err as { kind?: string; waitMs?: number } | null;
            const final = !!e?.kind && e.kind !== 'minute' && e.kind !== 'network';
            ctrl.olderFailed(gen, { waitMs: e?.waitMs ?? 0, final });
          })
          .finally(() => {
            if (feedRef.current === feed) setLoadingOlder(false);
          });
      },
    });
    controllerRef.current = ctrl;
    setActiveChart(ctrl);
    setChart(ctrl);
    if (import.meta.env.DEV) (window as unknown as { __cvt: ChartController }).__cvt = ctrl;
    // Tema/paleta (ajustes o sistema): app/theme.ts emite THEME_EVENT tras cambiar los tokens.
    const onTheme = () => ctrl.refreshTheme();
    window.addEventListener(THEME_EVENT, onTheme);
    return () => {
      window.removeEventListener(THEME_EVENT, onTheme);
      setActiveChart(null);
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setActive(active);
  }, [active]);

  // Tipo de gráfico e indicadores desde los ajustes.
  const chartType = useSettings((s) => s.chartType);
  const indicators = useSettings((s) => s.indicators);
  const meta = useLiveMarket((s) => s.meta);
  const unavailable = useLiveMarket((s) => s.status === 'unavailable');
  // Divisas: sin volumen → sin serie de volumen (nunca barras a 0 que parezcan "no se negocia").
  const noVolume = meta?.symbol === symbol && meta.hasVolume === false;
  useEffect(() => controllerRef.current?.setChartType(chartType), [chartType]);
  useEffect(
    () => controllerRef.current?.setIndicators(noVolume ? { ...indicators, volume: false } : indicators),
    [indicators, noVolume],
  );

  // Marca de agua con el mercado y la temporalidad.
  useEffect(() => {
    const pair = exchange !== 'US' && meta && meta.symbol === symbol ? `${meta.base}/${meta.quote}` : symbol;
    const tf = TIMEFRAMES.find((t) => t.id === timeframe)?.label ?? timeframe;
    controllerRef.current?.setWatermark(`${pair} · ${tf}`);
  }, [meta, exchange, symbol, timeframe]);

  // Un feed por símbolo + temporalidad.
  useEffect(() => {
    const ctrl = controllerRef.current!;
    ctrl.reset(timeframe);
    setLoading(true);
    setLoadingOlder(false);
    setError(null);
    setAway(false);
    const knownMeta = kind === 'crypto' ? getSymbolMeta(symbol) : null;
    liveMarket.set({
      last: null,
      hover: null,
      legend: null,
      error: null,
      ticker: null,
      dataAt: null,
      meta: knownMeta,
      kind,
      nextOpen: null,
      resume: null,
      signals: null,
    });
    if (needsKey) {
      setLoading(false);
      liveMarket.set({ status: 'paused', source: 'Twelve Data' });
      return;
    }

    // Caché local: se guarda lo que se ve, solo cuando está al día con la red (lo guardado no se re-guarda).
    let fresh = false;
    let lastTime = -Infinity;
    const key = seriesKey(exchange, symbol, timeframe);
    const id = marketId(exchange, symbol);
    const save = () => {
      const hostId = feed.hostId;
      if (!fresh || !hostId) return;
      const candles = ctrl.snapshot(MAX_CANDLES);
      const lm = liveMarket.get();
      if (candles.length)
        void writeSeries(key, candles, { hostId, meta: lm.meta, ticker: kind === 'crypto' ? null : lm.ticker });
    };
    // Al ir a segundo plano (en iOS no hay garantía de que termine, pero casi siempre lo hace).
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);

    // Lectura de indicadores: solo velas CERRADAS y solo con datos al día (la caché guarda la vela
    // en curso a medias: leerla daría un cierre falso). Se recalcula solo si cambia la última cerrada.
    let showingSaved = false;
    let lastTail: readonly Candle[] = [];
    let readKey = '';
    const intervalSec = timeframeSeconds(timeframe);
    // Margen para dar la vela por cerrada: en bolsa/divisas llega por sondeo (y puede ir con retraso).
    const closeMargin = kind === 'crypto' ? 3 : 90;
    // Si no llegan más datos (mercado que cierra, par poco negociado), la lectura se pone al día sola
    // cuando termina la vela en curso.
    let closeTimer: ReturnType<typeof setTimeout> | null = null;
    const updateSignals = () => {
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = null;
      if (showingSaved) {
        readKey = '';
        if (liveMarket.get().signals) liveMarket.set({ signals: null, readingTooNew: false });
        return;
      }
      const nowSec = Date.now() / 1000;
      const closed = untilProvisional(closedCandles(lastTail, kind, intervalSec, nowSec, closeMargin));
      const last = lastTail[lastTail.length - 1];
      if (last && closed.length < lastTail.length) {
        const wait = candleEndsAt(kind, intervalSec, last.time) + closeMargin - nowSec;
        closeTimer = setTimeout(updateSignals, Math.max(1, wait) * 1000 + 50);
      }
      const k = signalsKey(closed);
      if (k === readKey) return;
      readKey = k;
      const hasVolume = kind !== 'fx' && liveMarket.get().meta?.hasVolume !== false;
      // Bolsa: velas de distinta duración (la última de la sesión es más corta).
      // Solo intradía (en 1D/1S la "duración" saldría en horas de reloj, no de sesión). Nunca ≤ 0
      // (barras fuera de sesión, cierres tempranos): ahí se usa la duración nominal.
      const durationOf =
        kind === 'us' && intervalSec < 86400
          ? (t: number) => {
              const d = candleEndsAt(kind, intervalSec, t) - t;
              return d > 0 ? d : intervalSec;
            }
          : undefined;
      liveMarket.set({
        signals: readSignals(closed, { hasVolume, timeframe, durationOf, minMove: liveMarket.get().meta?.minMove }),
        readingTooNew: !closed.length && lastTail.length > 0,
      });
    };
    tailRef.current = (tail) => {
      lastTail = tail;
      updateSignals();
    };

    const handlers: StockFeedHandlers = {
      onSource: (h) => liveMarket.set({ source: h.label }),
      onMeta: (meta) => {
        ctrl.setMeta(meta);
        liveMarket.set({ meta });
        // Las formas de vela usan el tick (`minMove`): si la historia llegó antes, recalcular ya.
        readKey = '';
        updateSignals();
      },
      onHistory: (candles, info) => {
        showingSaved = !!info.stale;
        ctrl.setHistory(candles, info.stale);
        setLoading(false);
        setError(null);
        lastTime = candles.at(-1)?.time ?? -Infinity;
        liveMarket.set({
          last: candles.at(-1) ?? null,
          lastUpdate: info.stale ? (info.savedAt ?? null) : Date.now(),
          dataAt: info.stale ? (info.savedAt ?? null) : null,
        });
      },
      onCandles: (candles) => {
        ctrl.push(candles);
        liveMarket.set({ last: candles.at(-1)!, lastUpdate: Date.now() });
        // Vela cerrada (empieza otra): buen momento para guardar.
        const t = candles[candles.length - 1].time;
        if (t > lastTime) {
          if (lastTime !== -Infinity) save();
          lastTime = t;
        }
      },
      onFresh: () => {
        const firstFresh = !fresh;
        fresh = true;
        if (showingSaved) {
          // Ya al día: aplicar antes lo pendiente (la puesta al día sustituye la vela guardada a medias).
          showingSaved = false;
          lastTail = ctrl.snapshot(1001);
          updateSignals();
        }
        ctrl.markFresh();
        setError(null);
        liveMarket.set({ dataAt: null, error: null });
        if (firstFresh) save();
      },
      onTicker: (ticker) => {
        liveMarket.set({ ticker });
        // Bolsa/divisas: la fila de favoritos guarda este último precio conocido.
        if (kind !== 'crypto') applyExternalTicker(id, ticker);
        else noteFullTicker(symbol, ticker);
      },
      onStatus: (status) => liveMarket.set({ status }),
      onMarket: ({ nextOpen, resume }) => liveMarket.set({ nextOpen, resume }),
      onError: (msg) => {
        ctrl.cancelView();
        setError(msg);
        setLoading(false);
        liveMarket.set({ error: msg });
      },
    };
    const feed: ChartFeed =
      kind === 'crypto'
        ? new BinanceFeed(symbol, timeframe, handlers, knownMeta)
        : lazyFeed(
            async () => {
              const [{ StockFeed }, fh] = await Promise.all([loadStockFeed(), fhKey ? loadFinnhubLive() : null]);
              return () =>
                new StockFeed(kind, symbol, timeframe, tdKey, handlers, {
                  // Precio al segundo (opcional) con la clave de Finnhub: acciones de EE. UU. y divisas.
                  live: fh ? fh.finnhubLive() : null,
                });
            },
            (msg) => handlers.onError?.(msg),
          );
    feedRef.current = feed;
    return () => {
      save();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
      feed.stop();
      if (feedRef.current === feed) feedRef.current = null;
      tailRef.current = null;
      if (closeTimer) clearTimeout(closeTimer);
    };
    // La clave solo importa en bolsa: cambiarla en Ajustes no debe reiniciar un gráfico de cripto.
  }, [exchange, symbol, timeframe, retry, needsKey, kind === 'crypto' ? '' : tdKey, kind === 'crypto' ? '' : fhKey]);

  return (
    <div className="relative min-h-0 flex-1" data-chart-scope>
      <div ref={containerRef} className="absolute inset-0" />

      {needsKey ? (
        <div className="absolute inset-0 z-20 overflow-y-auto bg-bg p-4 md:p-8">
          <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-5">
            <Suspense fallback={null}>
              <ConnectKeyCard />
            </Suspense>
          </div>
        </div>
      ) : loading ? (
        <SkeletonCandles />
      ) : (
        <ChartLegend />
      )}

      {/* Siempre montado (aunque falte la clave): así un cambio de mercado apaga el modo de colocar. */}
      <DrawingLayer
        ctrl={needsKey ? null : chart}
        tapRef={tapRef}
        viewMovedRef={viewMovedRef}
        exchange={exchange}
        symbol={symbol}
        active={active && !needsKey}
      />

      {loadingOlder ? (
        <div className="pointer-events-none absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface/90 px-3 py-1 text-xs text-muted shadow">
          <span className="pulse-dot size-1.5 rounded-full bg-accent" aria-hidden />
          Cargando histórico…
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-0 z-10 grid place-items-center p-6">
          <div className="max-w-sm rounded-2xl border border-border bg-surface p-5 text-center shadow-lg">
            <p className="font-medium">No se pudieron cargar los datos</p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            {unavailable ? (
              // Reintentar no sirve: el mercado no existe en la fuente.
              <button
                type="button"
                onClick={() => openOverlay('search')}
                className="mt-4 min-h-11 rounded-xl bg-accent-solid px-5 font-medium text-white"
              >
                Buscar otro mercado
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRetry((n) => n + 1)}
                className="mt-4 min-h-11 rounded-xl bg-accent-solid px-5 font-medium text-white"
              >
                Reintentar
              </button>
            )}
          </div>
        </div>
      ) : null}

      {away && !loading ? (
        <button
          type="button"
          onClick={() => controllerRef.current?.scrollToNow()}
          className="absolute right-16 bottom-10 z-10 flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-surface/90 px-4 text-sm font-medium shadow-lg backdrop-blur"
          aria-label="Volver a la vela actual"
        >
          Ahora <span aria-hidden>⇥</span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * Feed que se crea cuando termina de descargarse su código. Mientras tanto no tiene host ni histórico
 * antiguo; si se para antes, no llega a crearse.
 */
function lazyFeed(load: () => Promise<() => ChartFeed>, onError: (msg: string) => void): ChartFeed {
  let feed: ChartFeed | null = null;
  let stopped = false;
  load().then(
    (create) => {
      if (!stopped) feed = create();
    },
    () => {
      if (!stopped) onError('Comprueba tu conexión a internet y vuelve a intentarlo.');
    },
  );
  return {
    loadOlder: (before) => (feed ? feed.loadOlder(before) : Promise.reject(new Error('Feed sin cargar'))),
    get hostId() {
      return feed?.hostId ?? null;
    },
    stop() {
      stopped = true;
      feed?.stop();
    },
  };
}

/** Velas grises de esqueleto mientras carga el histórico. */
function SkeletonCandles() {
  const bars = [38, 52, 44, 61, 57, 70, 64, 48, 55, 66, 72, 59, 68, 77, 71, 63, 74, 80, 69, 76, 84, 78];
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex items-end gap-[3%] px-6 pb-16"
      aria-label="Cargando gráfico"
    >
      {bars.map((h, i) => (
        <div key={i} className="skeleton flex-1 rounded-sm" style={{ height: `${h * 0.6}%`, opacity: 0.5 }} />
      ))}
    </div>
  );
}
