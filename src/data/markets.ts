import { useSyncExternalStore } from 'react';
import type { ConnectionStatus, SymbolMeta } from '../core/types';
import { marketBoard } from '../state/marketBoard';
import { loadCatalog } from './binance/catalog';
import { resolveBinanceHost, type BinanceHost } from './binance/hosts';
import { fetchMarketVolumes, fetchSparkline, fetchTickers } from './binance/rest';
import { WatchFeed } from './binance/watchFeed';

/**
 * Servicio de mercados (singleton, sin React): catálogo para la búsqueda, y precios + sparklines
 * de los símbolos vigilados (watchlist). La UI lo lee con `useMarkets`.
 */
export interface MarketsState {
  catalog: SymbolMeta[] | null;
  catalogError: string | null;
  /** Volumen 24 h por símbolo (cotización), para ordenar la búsqueda. */
  volumes: ReadonlyMap<string, number>;
  watchStatus: ConnectionStatus;
  /** Fuente de datos (p. ej. "Binance.US"), para explicar por qué faltan pares. */
  source: string | null;
}

const SPARK_TTL_MS = 10 * 60 * 1000;
const VOLUME_TTL_MS = 15 * 60 * 1000;
const SPARK_CONCURRENCY = 4;

let state: MarketsState = { catalog: null, catalogError: null, volumes: new Map(), watchStatus: 'connecting', source: null };
const listeners = new Set<() => void>();
function set(p: Partial<MarketsState>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}

export function useMarkets<T>(select: (s: MarketsState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => select(state),
  );
}

let hostPromise: Promise<BinanceHost> | null = null;
function host() {
  hostPromise ??= resolveBinanceHost().catch((e) => {
    hostPromise = null;
    throw e;
  });
  return hostPromise;
}

// ---------- Catálogo y volúmenes ----------

let catalogLoading: Promise<void> | null = null;

export function ensureCatalog(): Promise<void> {
  if (state.catalog) return Promise.resolve();
  catalogLoading ??= (async () => {
    try {
      const h = await host();
      const catalog = await loadCatalog(h);
      catalogIndex = new Map(catalog.map((m) => [m.symbol, m]));
      set({ catalog, catalogError: null, source: h.label });
      for (const m of catalog) if (watched.has(m.symbol)) marketBoard.patch(m.symbol, { meta: m });
    } catch (e) {
      set({ catalogError: e instanceof Error ? e.message : String(e) });
    } finally {
      catalogLoading = null;
    }
  })();
  return catalogLoading;
}

let volumesAt = 0;
let volumesLoading = false;

/** Volúmenes de todo el mercado (peso 80): solo al abrir la búsqueda y con caché. */
export async function ensureVolumes() {
  if (volumesLoading || Date.now() - volumesAt < VOLUME_TTL_MS) return;
  volumesLoading = true;
  try {
    const volumes = await fetchMarketVolumes(await host());
    volumesAt = Date.now();
    set({ volumes });
  } catch {
    /* sin volúmenes la búsqueda sigue funcionando */
  } finally {
    volumesLoading = false;
  }
}

let catalogIndex = new Map<string, SymbolMeta>();

export function getSymbolMeta(symbol: string): SymbolMeta | null {
  return catalogIndex.get(symbol) ?? null;
}

/** false si el catálogo está cargado y el símbolo no existe en este host. */
export function isAvailable(symbol: string): boolean {
  return !state.catalog || catalogIndex.has(symbol);
}

// ---------- Watchlist ----------

const watched = new Set<string>();
let feed: WatchFeed | null = null;
const sparkAt = new Map<string, number>();
const sparkQueue: string[] = [];
let sparkActive = 0;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

async function pumpSparks(h: BinanceHost) {
  while (sparkActive < SPARK_CONCURRENCY && sparkQueue.length) {
    const symbol = sparkQueue.shift()!;
    if (!watched.has(symbol)) continue;
    sparkActive++;
    void fetchSparkline(h, symbol)
      .then((v) => {
        sparkAt.set(symbol, Date.now());
        const live = marketBoard.get(symbol).ticker?.last;
        if (live !== undefined && v.length) v[v.length - 1] = live;
        marketBoard.patch(symbol, { spark: v });
      })
      .catch(() => {
        /* se reintentará en el siguiente refresco */
      })
      .finally(() => {
        sparkActive--;
        void pumpSparks(h);
      });
  }
}

function queueSparks(h: BinanceHost, symbols: Iterable<string>, force = false) {
  const now = Date.now();
  for (const s of symbols) {
    if (!force && now - (sparkAt.get(s) ?? 0) < SPARK_TTL_MS) continue;
    if (!sparkQueue.includes(s)) sparkQueue.push(s);
  }
  void pumpSparks(h);
}

async function refreshTickers(h: BinanceHost, symbols: string[]) {
  // Con el catálogo cargado, no pedir símbolos que este host no tiene (un 400 tumba el lote entero).
  if (state.catalog) symbols = symbols.filter((s) => catalogIndex.has(s));
  if (!symbols.length) return;
  try {
    const tickers = await fetchTickers(h, symbols);
    for (const [s, t] of tickers) if (watched.has(s)) applyTicker(s, t);
  } catch {
    /* el WS los traerá */
  }
}

function applyTicker(symbol: string, t: NonNullable<ReturnType<typeof marketBoard.get>['ticker']>) {
  const cur = marketBoard.get(symbol);
  let spark = cur.spark;
  if (spark && spark.length && spark[spark.length - 1] !== t.last) {
    spark = spark.slice();
    spark[spark.length - 1] = t.last;
  }
  marketBoard.patch(symbol, { ticker: t, spark });
}

/** Fija los símbolos vigilados (favoritos + símbolo activo). */
export async function setWatched(symbols: readonly string[]) {
  const next = new Set(symbols);
  const added = [...next].filter((s) => !watched.has(s));
  watched.clear();
  for (const s of next) watched.add(s);

  let h: BinanceHost;
  try {
    h = await host();
  } catch {
    set({ watchStatus: 'offline' });
    return;
  }

  for (const s of added) {
    const meta = getSymbolMeta(s);
    if (meta) marketBoard.patch(s, { meta });
  }

  if (!feed) {
    feed = new WatchFeed(h, {
      onTicker: (s, t) => {
        if (watched.has(s)) applyTicker(s, t);
      },
      onStatus: (watchStatus) => set({ watchStatus }),
      onResume: () => {
        void refreshTickers(h, [...watched]);
        queueSparks(h, watched);
      },
    });
  }
  feed.setSymbols([...watched]);

  void refreshTickers(h, added);
  queueSparks(h, added);
  refreshTimer ??= setInterval(() => queueSparks(h, watched), SPARK_TTL_MS);
  set({ source: h.label });
}
