import { useEffect, useRef, useState } from 'react';
import type { Timeframe } from '../core/types';
import { BinanceFeed } from '../data/binance/feed';
import { liveMarket } from '../state/liveMarket';
import { ChartController } from './chartController';

interface Props {
  symbol: string;
  timeframe: Timeframe;
}

/** Gráfico a pantalla completa conectado al mercado en vivo. */
export function ChartView({ symbol, timeframe }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<ChartController | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [away, setAway] = useState(false);
  const [retry, setRetry] = useState(0);

  // El gráfico se crea una vez.
  useEffect(() => {
    const ctrl = new ChartController(containerRef.current!, {
      onHover: (c) => liveMarket.set({ hover: c }),
      onScrolledAway: setAway,
    });
    controllerRef.current = ctrl;
    if (import.meta.env.DEV) (window as unknown as { __cvt: ChartController }).__cvt = ctrl;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onTheme = () => ctrl.refreshTheme();
    mq.addEventListener('change', onTheme);
    return () => {
      mq.removeEventListener('change', onTheme);
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  // Un feed por símbolo + temporalidad.
  useEffect(() => {
    const ctrl = controllerRef.current!;
    ctrl.setTimeframe(timeframe);
    setLoading(true);
    setError(null);
    liveMarket.set({ last: null, hover: null, error: null, ticker: null, meta: null });
    const feed = new BinanceFeed(symbol, timeframe, {
      onSource: (h) => liveMarket.set({ source: h.label }),
      onMeta: (meta) => {
        ctrl.setMeta(meta);
        liveMarket.set({ meta });
      },
      onHistory: (candles) => {
        ctrl.setHistory(candles);
        setLoading(false);
        liveMarket.set({ last: candles.at(-1) ?? null, lastUpdate: Date.now() });
      },
      onCandles: (candles) => {
        ctrl.push(candles);
        liveMarket.set({ last: candles.at(-1)!, lastUpdate: Date.now() });
      },
      onTicker: (ticker) => liveMarket.set({ ticker }),
      onStatus: (status) => liveMarket.set({ status }),
      onError: (msg) => {
        setError(msg);
        setLoading(false);
        liveMarket.set({ error: msg });
      },
    });
    return () => feed.stop();
  }, [symbol, timeframe, retry]);

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={containerRef} className="absolute inset-0" />

      {loading ? <SkeletonCandles /> : null}

      {error ? (
        <div className="absolute inset-0 z-10 grid place-items-center p-6">
          <div className="max-w-sm rounded-2xl border border-border bg-surface p-5 text-center shadow-lg">
            <p className="font-medium">No se pudieron cargar los datos</p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <button
              type="button"
              onClick={() => setRetry((n) => n + 1)}
              className="mt-4 min-h-11 rounded-xl bg-accent px-5 font-medium text-white"
            >
              Reintentar
            </button>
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

/** Velas grises de esqueleto mientras carga el histórico. */
function SkeletonCandles() {
  const bars = [38, 52, 44, 61, 57, 70, 64, 48, 55, 66, 72, 59, 68, 77, 71, 63, 74, 80, 69, 76, 84, 78];
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end gap-[3%] px-6 pb-16" aria-label="Cargando gráfico">
      {bars.map((h, i) => (
        <div key={i} className="skeleton flex-1 rounded-sm" style={{ height: `${h * 0.6}%`, opacity: 0.5 }} />
      ))}
    </div>
  );
}
