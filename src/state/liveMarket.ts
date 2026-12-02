import { useSyncExternalStore } from 'react';
import type { Candle, ConnectionStatus, SymbolMeta, Ticker24h } from '../core/types';
import type { LegendValues } from '../chart/indicatorEngine';
import type { MarketKind } from '../core/market';
import type { SignalReport } from '../core/signals';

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
  /** Hay velas pero ninguna cerrada todavía (mercado recién listado): explicar en vez de "sin datos". */
  readingTooNew: boolean;
  /** Qué mercado es (para decir "Bolsa cerrada" o "Mercado de divisas cerrado"). */
  kind: MarketKind;
  /** Con el mercado cerrado: próxima apertura (ms). */
  nextOpen: number | null;
  /** En pausa por ahorro de consultas: reanudar al tocar la píldora. */
  resume: (() => void) | null;
  /** Lectura de indicadores sobre las velas cerradas. null = aún no hay (cargando, datos guardados…). */
  signals: SignalReport | null;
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
  readingTooNew: false,
  kind: 'crypto',
  nextOpen: null,
  resume: null,
  signals: null,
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
