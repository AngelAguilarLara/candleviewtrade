import type { Ticker24h } from '../core/types';
import { readMeta, writeMeta } from './cache/db';

/**
 * Últimos precios de la watchlist guardados en IndexedDB, para enseñarlos (atenuados y con su hora)
 * al arrancar sin conexión. Un único registro: < 50 favoritos × 24 números = pocos KB y un `put` atómico.
 */

export const WATCH_CACHE_KEY = 'watch';
export const WATCH_CACHE_FORMAT = 1;
/** Datos más viejos no se enseñan (un precio de hace semanas confunde más que ayuda). */
export const WATCH_MAX_AGE_MS = 7 * 86400_000;

export interface WatchCacheEntry {
  ticker: Ticker24h;
  spark: number[] | null;
  /** Hora (ms) del último dato EN VIVO de ese símbolo (no la del volcado). */
  at: number;
}

export interface WatchCacheValue {
  v: number;
  hostId: string;
  entries: Record<string, WatchCacheEntry>;
}

function validTicker(t: unknown): t is Ticker24h {
  if (!t || typeof t !== 'object') return false;
  const x = t as Record<string, unknown>;
  return ['last', 'open', 'high', 'low', 'quoteVolume'].every((k) => typeof x[k] === 'number' && Number.isFinite(x[k]));
}

/** Entradas utilizables de un registro leído (formato correcto, válidas y no caducadas). */
export function usableEntries(value: unknown, now = Date.now(), hostId: string | null = null): Map<string, WatchCacheEntry> {
  const out = new Map<string, WatchCacheEntry>();
  if (!value || typeof value !== 'object') return out;
  const v = value as Partial<WatchCacheValue>;
  if (v.v !== WATCH_CACHE_FORMAT || !v.entries || typeof v.entries !== 'object') return out;
  // Otro exchange (binance.com y binance.us tienen precios distintos). Host desconocido: se acepta.
  if (hostId && v.hostId && v.hostId !== hostId) return out;
  for (const [sym, e] of Object.entries(v.entries)) {
    if (!e || typeof e.at !== 'number' || now - e.at > WATCH_MAX_AGE_MS || e.at > now + 60_000) continue;
    if (!validTicker(e.ticker)) continue;
    const spark = Array.isArray(e.spark) && e.spark.every((n) => typeof n === 'number') ? e.spark : null;
    out.set(sym, { ticker: e.ticker, spark, at: e.at });
  }
  return out;
}

/**
 * Registro a guardar: por cada símbolo vigilado, su dato vivo (con la hora del último tick)
 * o, si en esta sesión no llegó ninguno, lo que ya estaba guardado (con SU hora, sin rejuvenecerlo).
 * Lo que ya no es favorito se purga.
 */
export function buildWatchCache(
  watched: Iterable<string>,
  live: (symbol: string) => WatchCacheEntry | null,
  previous: ReadonlyMap<string, WatchCacheEntry>,
  hostId: string,
): WatchCacheValue {
  const entries: Record<string, WatchCacheEntry> = {};
  for (const s of watched) {
    const e = live(s) ?? previous.get(s);
    if (e) entries[s] = e;
  }
  return { v: WATCH_CACHE_FORMAT, hostId, entries };
}

export async function loadWatchCache(hostId: string | null): Promise<Map<string, WatchCacheEntry>> {
  const rec = await readMeta<WatchCacheValue>(WATCH_CACHE_KEY);
  return usableEntries(rec?.value, Date.now(), hostId);
}

export function saveWatchCache(value: WatchCacheValue): Promise<boolean> {
  return writeMeta(WATCH_CACHE_KEY, value);
}
