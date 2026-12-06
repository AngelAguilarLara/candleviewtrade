import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Candle, SymbolMeta, Ticker24h } from '../../core/types';

/**
 * Caché local en IndexedDB. Es PRESCINDIBLE: el navegador puede borrarla entera y la app debe
 * funcionar igual. Por eso ninguna función lanza: ante cualquier fallo devuelven null/false.
 *
 * - `series`: últimas velas por mercado+temporalidad (`BINANCE:BTCUSDT:1h`), con LRU.
 * - `meta`: catálogo, sparklines, últimos tickers… (valor + fecha).
 */

/** Versión del formato de un registro de serie (si cambia, se descartan los viejos). */
export const SERIES_FORMAT = 1;

export interface CachedSeries {
  key: string;
  v: number;
  /** Host del que vienen (binance.com y binance.us tienen precios distintos). */
  hostId: string;
  meta: SymbolMeta | null;
  /** Resumen del día (bolsa): con el mercado cerrado se enseña sin volver a consultarlo. Opcional. */
  ticker?: Ticker24h | null;
  /** Velas en UTC (nunca en tiempo de gráfico). */
  candles: Candle[];
  /** Cuándo se guardó (ms). */
  savedAt: number;
  lastAccess: number;
}

interface MetaRecord {
  key: string;
  value: unknown;
  savedAt: number;
}

interface CacheSchema extends DBSchema {
  series: { key: string; value: CachedSeries; indexes: { lastAccess: number } };
  meta: { key: string; value: MetaRecord };
}

const DB_NAME = 'cvt-cache';
const DB_VERSION = 1;
/** Velas guardadas por serie (las más recientes). */
export const MAX_CANDLES = 1500;
/** Series guardadas como máximo (LRU por último acceso). */
export const MAX_SERIES = 40;

let dbPromise: Promise<IDBPDatabase<CacheSchema> | null> | null = null;
/** Tras un fallo al abrir la base, cuándo se vuelve a intentar. */
export const DB_RETRY_MS = 30_000;

function db(): Promise<IDBPDatabase<CacheSchema> | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') return (dbPromise = Promise.resolve(null));
  dbPromise = openDB<CacheSchema>(DB_NAME, DB_VERSION, {
    upgrade(d) {
      // Esquema nuevo = caché nueva: perderla no importa.
      for (const name of [...d.objectStoreNames]) d.deleteObjectStore(name);
      const series = d.createObjectStore('series', { keyPath: 'key' });
      series.createIndex('lastAccess', 'lastAccess');
      d.createObjectStore('meta', { keyPath: 'key' });
    },
    // Otra pestaña con una versión nueva necesita que cerremos la conexión.
    blocking() {
      void dbPromise?.then((x) => x?.close());
      dbPromise = null;
    },
    // El navegador cerró la conexión (p. ej. al liberar espacio): reabrir en la próxima operación.
    terminated() {
      dbPromise = null;
    },
  }).catch(() => {
    // Modo privado antiguo, bloqueado por el usuario, fallo puntual…: sin caché por ahora, pero se
    // vuelve a intentar pasado un rato (un fallo pasajero no debe dejarla apagada toda la sesión).
    setTimeout(() => {
      if (dbPromise === failed) dbPromise = null;
    }, DB_RETRY_MS);
    return null;
  });
  const failed = dbPromise;
  return dbPromise;
}

export function seriesKey(exchange: string, symbol: string, tf: string): string {
  return `${exchange}:${symbol}:${tf}`;
}

export async function readSeries(key: string): Promise<CachedSeries | null> {
  try {
    const d = await db();
    if (!d) return null;
    const rec = await d.get('series', key);
    if (!rec || rec.v !== SERIES_FORMAT || !Array.isArray(rec.candles) || !rec.candles.length) return null;
    // `lastAccess` se actualiza al guardar (la serie abierta se guarda enseguida).
    return rec;
  } catch {
    return null;
  }
}

async function pruneSeries(d: IDBPDatabase<CacheSchema>, keep: number) {
  const tx = d.transaction('series', 'readwrite');
  const count = await tx.store.count();
  let toDelete = count - keep;
  if (toDelete > 0) {
    // Recorre de menos a más reciente por último acceso.
    let cursor = await tx.store.index('lastAccess').openCursor();
    while (cursor && toDelete > 0) {
      await cursor.delete();
      toDelete--;
      cursor = await cursor.continue();
    }
  }
  await tx.done;
}

function isQuota(e: unknown) {
  return e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
}

/** Guarda las últimas velas de una serie. Devuelve false si no se pudo (sin lanzar). */
export async function writeSeries(
  key: string,
  candles: readonly Candle[],
  info: { hostId: string; meta: SymbolMeta | null; ticker?: Ticker24h | null } = { hostId: '', meta: null },
): Promise<boolean> {
  if (!candles.length) return false;
  try {
    const d = await db();
    if (!d) return false;
    const now = Date.now();
    const rec: CachedSeries = {
      key,
      v: SERIES_FORMAT,
      hostId: info.hostId,
      meta: info.meta,
      ...(info.ticker ? { ticker: info.ticker } : {}),
      candles: candles.slice(-MAX_CANDLES),
      savedAt: now,
      lastAccess: now,
    };
    try {
      await d.put('series', rec);
    } catch (e) {
      if (!isQuota(e)) throw e;
      // Sin espacio: quitar la mitad más antigua y reintentar una vez.
      await pruneSeries(d, Math.floor(MAX_SERIES / 2));
      await d.put('series', rec);
    }
    await pruneSeries(d, MAX_SERIES);
    return true;
  } catch {
    return false;
  }
}

export async function readMeta<T>(key: string, maxAgeMs = Infinity): Promise<{ value: T; savedAt: number } | null> {
  try {
    const d = await db();
    if (!d) return null;
    const rec = await d.get('meta', key);
    if (!rec || Date.now() - rec.savedAt > maxAgeMs) return null;
    return { value: rec.value as T, savedAt: rec.savedAt };
  } catch {
    return null;
  }
}

export async function writeMeta(key: string, value: unknown): Promise<boolean> {
  try {
    const d = await db();
    if (!d) return false;
    await d.put('meta', { key, value, savedAt: Date.now() });
    return true;
  } catch {
    return false;
  }
}

/** Borra toda la caché (Ajustes → "Borrar caché local"). Los favoritos y ajustes no se tocan. */
export async function clearCache(): Promise<boolean> {
  try {
    const d = await db();
    if (!d) return false;
    await Promise.all([d.clear('series'), d.clear('meta')]);
    return true;
  } catch {
    return false;
  }
}

/** Solo para tests: cerrar y olvidar la conexión. */
export async function resetCacheForTests() {
  const d = await dbPromise;
  d?.close();
  dbPromise = null;
}
