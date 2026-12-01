import type { SymbolMeta } from '../../core/types';
import { precisionFromTickSize } from '../../core/format/price';
import type { BinanceHost } from './hosts';
import { compactCatalog, type CatalogRow, type RawSymbol } from './catalogCompact';

/**
 * Catálogo de símbolos (para la búsqueda y la precisión de la watchlist).
 * `exchangeInfo` completo pesa ~2,6 MB (54 KB gzip): se pide como mucho una vez al día
 * y se guarda compactado por host (binance.us tiene otro listado).
 */

const TTL_MS = 24 * 60 * 60 * 1000;
const key = (hostId: string) => `cvt:catalog:${hostId}`;

export { compactCatalog };

export function expandCatalog(rows: readonly CatalogRow[]): SymbolMeta[] {
  return rows.map(([symbol, base, quote, tick]) => ({
    symbol,
    base,
    quote,
    precision: precisionFromTickSize(tick),
    minMove: +tick,
  }));
}

interface Deps {
  fetch: typeof fetch;
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  now: () => number;
}

function defaultStorage(): Deps['storage'] {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const memo = new Map<string, Promise<SymbolMeta[]>>();

/** Devuelve el catálogo del host (caché en memoria → localStorage 24 h → red). */
export function loadCatalog(host: BinanceHost, deps: Partial<Deps> = {}): Promise<SymbolMeta[]> {
  const d: Deps = {
    fetch: deps.fetch ?? ((...a) => fetch(...a)),
    storage: deps.storage === undefined ? defaultStorage() : deps.storage,
    now: deps.now ?? Date.now,
  };
  const useMemo = Object.keys(deps).length === 0;
  const cached = useMemo ? memo.get(host.id) : undefined;
  if (cached) return cached;

  const run = (async () => {
    try {
      const raw = d.storage?.getItem(key(host.id));
      if (raw) {
        const saved = JSON.parse(raw) as { at: number; rows: CatalogRow[] };
        if (d.now() - saved.at < TTL_MS && Array.isArray(saved.rows) && saved.rows.length) {
          return expandCatalog(saved.rows);
        }
      }
    } catch {
      /* caché corrupta */
    }
    const url = `${host.rest}/api/v3/exchangeInfo`;
    // En el navegador se procesa en un Worker; en tests (fetch inyectado) o sin Worker, aquí mismo.
    const rows = !deps.fetch && typeof Worker !== 'undefined' ? await viaWorker(url) : await direct(url, d.fetch);
    try {
      d.storage?.setItem(key(host.id), JSON.stringify({ at: d.now(), rows }));
    } catch {
      /* sin espacio o bloqueado: se usa solo en memoria */
    }
    return expandCatalog(rows);
  })();

  if (useMemo) {
    memo.set(host.id, run);
    run.catch(() => memo.delete(host.id));
  }
  return run;
}

async function direct(url: string, f: typeof fetch): Promise<CatalogRow[]> {
  const res = await f(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} al cargar la lista de mercados`);
  const data = (await res.json()) as { symbols: RawSymbol[] };
  return compactCatalog(data.symbols);
}

function viaWorker(url: string): Promise<CatalogRow[]> {
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./catalog.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      direct(url, fetch).then(resolve, reject);
      return;
    }
    worker.onmessage = (e: MessageEvent<{ rows?: CatalogRow[]; error?: string }>) => {
      worker.terminate();
      if (e.data.rows) resolve(e.data.rows);
      else reject(new Error(e.data.error ?? 'Error al cargar la lista de mercados'));
    };
    worker.onerror = () => {
      worker.terminate();
      direct(url, fetch).then(resolve, reject);
    };
    worker.postMessage({ url });
  });
}
