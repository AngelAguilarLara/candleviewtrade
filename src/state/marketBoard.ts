import { useCallback, useSyncExternalStore } from 'react';
import type { SymbolMeta, Ticker24h } from '../core/types';

/**
 * Precios de la watchlist, fuera de React: llegan muchos ticks por segundo pero cada fila
 * solo se repinta (como mucho una vez por fotograma) cuando cambia SU símbolo.
 */
export interface BoardEntry {
  ticker: Ticker24h | null;
  /** Cierres 1h de las últimas 24 h (el último se sustituye por el precio en vivo). */
  spark: number[] | null;
  meta: SymbolMeta | null;
  /** Si el precio viene de la caché local: hora (ms) de ese dato. null = en vivo (o sin dato). */
  savedAt: number | null;
}

const EMPTY: BoardEntry = { ticker: null, spark: null, meta: null, savedAt: null };

const entries = new Map<string, BoardEntry>();
const listeners = new Map<string, Set<() => void>>();
const anyListeners = new Set<() => void>();
const dirty = new Set<string>();
let frame: number | null = null;
let version = 0;

function schedule() {
  if (frame !== null) return;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb: () => void) => setTimeout(cb, 16);
  frame = raf(() => {
    frame = null;
    const syms = [...dirty];
    dirty.clear();
    version++;
    for (const s of syms) listeners.get(s)?.forEach((l) => l());
    anyListeners.forEach((l) => l());
  }) as unknown as number;
}

export const marketBoard = {
  get: (symbol: string): BoardEntry => entries.get(symbol) ?? EMPTY,
  patch(symbol: string, p: Partial<BoardEntry>) {
    entries.set(symbol, { ...(entries.get(symbol) ?? EMPTY), ...p });
    dirty.add(symbol);
    schedule();
  },
  subscribe(symbol: string, l: () => void) {
    let set = listeners.get(symbol);
    if (!set) listeners.set(symbol, (set = new Set()));
    set.add(l);
    return () => {
      set.delete(l);
    };
  },
  /** Para la ordenación por %/volumen: avisa de cualquier cambio (ya agrupado por fotograma). */
  subscribeAny(l: () => void) {
    anyListeners.add(l);
    return () => {
      anyListeners.delete(l);
    };
  },
  version: () => version,
};

/** Clave en el tablero: el símbolo para Binance (como siempre) y el id completo para bolsa/divisas. */
export function boardKey(exchange: string, symbol: string): string {
  return exchange === 'BINANCE' ? symbol : `${exchange}:${symbol}`;
}

export function useBoardEntry(symbol: string): BoardEntry {
  const sub = useCallback((l: () => void) => marketBoard.subscribe(symbol, l), [symbol]);
  return useSyncExternalStore(sub, () => marketBoard.get(symbol));
}
