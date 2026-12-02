import { useSyncExternalStore } from 'react';
import type { Candle, ConnectionStatus, SymbolMeta, Ticker24h } from '../core/types';
import type { LegendValues } from '../chart/indicatorEngine';

/**
 * Estado del mercado en vivo, fuera de React/Zustand: se actualiza con cada tick
 * pero notifica a los componentes como mucho una vez por fotograma.
 */
export interface LiveMarket {
  status: ConnectionStatus;
  source: string | null;
  meta: SymbolMeta | null;
  ticker: Ticker24h | null;
  last: Candle | null;
  /** Vela bajo la cruz (null si no hay cruz). */
  hover: Candle | null;
  /** Valores de indicadores para la leyenda (bajo la cruz o de la última vela). */
  legend: LegendValues | null;
  lastUpdate: number | null;
  /** Si lo que se ve viene de la caché local: cuándo se guardó (ms). null = datos al día. */
  dataAt: number | null;
  error: string | null;
}

const initial: LiveMarket = {
  status: 'connecting',
  source: null,
  meta: null,
  ticker: null,
  last: null,
  hover: null,
  legend: null,
  lastUpdate: null,
  dataAt: null,
  error: null,
};

let state: LiveMarket = initial;
const listeners = new Set<() => void>();
let frame: number | null = null;

function notify() {
  if (frame !== null) return;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb: () => void) => setTimeout(cb, 16);
  frame = raf(() => {
    frame = null;
    listeners.forEach((l) => l());
  }) as unknown as number;
}

export const liveMarket = {
  get: () => state,
  set(patch: Partial<LiveMarket>) {
    state = { ...state, ...patch };
    notify();
  },
  reset() {
    state = initial;
    notify();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useLiveMarket<T>(select: (s: LiveMarket) => T): T {
  return useSyncExternalStore(liveMarket.subscribe, () => select(liveMarket.get()));
}
