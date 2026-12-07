import { useSyncExternalStore } from 'react';
import type { ConnectionStatus, SymbolMeta, Ticker24h } from '../core/types';
import { retryDelay } from './binance/feed';
import { buildWatchCache, loadWatchCache, saveWatchCache, type WatchCacheEntry } from './watchCache';
import { marketBoard } from '../state/marketBoard';
import { loadCatalog } from './binance/catalog';
import { knownBinanceHostId, onBinanceHostChange, resolveBinanceHost, type BinanceHost } from './binance/hosts';
import { fetchAllTickers, fetchMarketVolumes, fetchSparkline, fetchTickers } from './binance/rest';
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

/** Host con el que se abrió el WS de la watchlist. */
let feedHostId: string | null = null;

// Si el gráfico cambia de host (bloqueo, VPN, viaje), la watchlist lo sigue: nunca precios de dos exchanges.
onBinanceHostChange((h) => {
  hostPromise = Promise.resolve(h);
  if (!feed || feedHostId === h.id) return;
  feed.stop();
  feed = null;
  for (const s of watched) pendingAdded.add(s);
  void ensureWatchFeed();
});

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

/** Mapa del día: todo el mercado (peso 80), como mucho una vez por minuto. */
const ALL_TICKERS_TTL_MS = 60_000;
let allTickers: { at: number; data: Map<string, Ticker24h> } | null = null;
let allTickersLoading: Promise<Map<string, Ticker24h>> | null = null;

export function loadAllTickers(): Promise<Map<string, Ticker24h>> {
  if (allTickers && Date.now() - allTickers.at < ALL_TICKERS_TTL_MS) return Promise.resolve(allTickers.data);
  allTickersLoading ??= host()
    .then((h) => fetchAllTickers(h))
    .then((data) => {
      allTickers = { at: Date.now(), data };
      return data;
    })
    .finally(() => {
      allTickersLoading = null;
    });
  return allTickersLoading;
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

/** Sparkline guardada más vieja que esto: al llegar el primer precio vivo se descarta (dibujaría un salto falso). */
const STALE_SPARK_MS = 2 * 3600_000;

/**
 * Datos que el miniTicker de la watchlist no trae (volumen base, operaciones, precio medio) y sí el
 * ticker completo del gráfico abierto: se añaden a la fila para que también se guarden y, sin conexión,
 * el panel no enseñe "—". Solo mientras son recientes (son de las últimas 24 h: cambian despacio).
 */
const fullExtras = new Map<string, { volume?: number; vwap?: number; count?: number; at: number }>();
const EXTRAS_MAX_AGE_MS = 15 * 60_000;

/** Ticker completo de cripto llegado al gráfico abierto (símbolo de Binance, p. ej. BTCUSDT). */
export function noteFullTicker(symbol: string, t: Ticker24h) {
  if (t.volume === undefined && t.count === undefined && t.vwap === undefined) return;
  fullExtras.set(`${knownBinanceHostId() ?? ''}:${symbol}`, { volume: t.volume, vwap: t.vwap, count: t.count, at: Date.now() });
}

/** Completa un ticker de la watchlist con los datos del ticker completo, si son recientes. */
export function withExtras(t: Ticker24h, extras: { volume?: number; vwap?: number; count?: number; at: number } | undefined, now: number): Ticker24h {
  if (!extras || now - extras.at > EXTRAS_MAX_AGE_MS) return t;
  return {
    ...t,
    volume: t.volume ?? extras.volume,
    vwap: t.vwap ?? extras.vwap,
    count: t.count ?? extras.count,
  };
}

/** ÚNICO punto por el que entra un ticker vivo (WS o REST) de la watchlist. */
function applyTicker(symbol: string, raw: Ticker24h) {
  // Por host: binance.com y binance.us son mercados distintos.
  const t = withExtras(raw, fullExtras.get(`${knownBinanceHostId() ?? ''}:${symbol}`), Date.now());
  const cur = marketBoard.get(symbol);
  let spark = cur.spark;
  // Solo si la sparkline es la guardada (si ya llegó una nueva por REST, `sparkAt` lo sabe).
  if (cur.savedAt !== null && !sparkAt.has(symbol) && Date.now() - cur.savedAt > STALE_SPARK_MS) spark = null;
  if (spark && spark.length && spark[spark.length - 1] !== t.last) {
    spark = spark.slice();
    spark[spark.length - 1] = t.last;
  }
  marketBoard.patch(symbol, { ticker: t, spark, savedAt: null });
  liveAt.set(symbol, Date.now());
  cacheDirty = true;
}

// ---------- Caché local de la watchlist (arranque sin conexión) ----------

const liveAt = new Map<string, number>();
let cached = new Map<string, WatchCacheEntry>();
let cacheDirty = false;
let cacheHostId = '';
const CACHE_FLUSH_MS = 30_000;

/** Al arrancar: pinta los últimos precios guardados (solo donde aún no hay dato vivo). */
export async function restoreWatchCache() {
  cached = await loadWatchCache(knownBinanceHostId());
  for (const [s, e] of cached) {
    const cur = marketBoard.get(s);
    if (cur.ticker !== null) continue; // ya llegó el vivo: no pisarlo con lo viejo
    marketBoard.patch(s, { ticker: e.ticker, spark: cur.spark ?? e.spark, savedAt: e.at });
  }
  if (typeof window === 'undefined') return;
  setInterval(() => void flushWatchCache(), CACHE_FLUSH_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushWatchCache();
  });
  window.addEventListener('pagehide', () => void flushWatchCache());
}

/** "Borrar caché local": olvidar también lo guardado en memoria (si no, el próximo volcado lo reescribiría). */
export function resetWatchCache() {
  cached = new Map();
  cacheDirty = false;
  flushGen++;
}
let flushGen = 0;

/** Vuelca a IndexedDB solo si llegaron precios vivos desde el último volcado. */
async function flushWatchCache() {
  if (!cacheDirty) return;
  cacheDirty = false;
  const value = buildWatchCache(
    [...watched, ...otherWatched],
    (s) => {
      const at = liveAt.get(s);
      const e = marketBoard.get(s);
      // Vivo en esta sesión: cripto (savedAt null) o bolsa consultada ahora (savedAt = su hora de consulta).
      return at !== undefined && e.ticker && (e.savedAt === null || e.savedAt === at) ? { ticker: e.ticker, spark: e.spark, at } : null;
    },
    cached,
    cacheHostId,
  );
  cached = new Map(Object.entries(value.entries));
  const gen = flushGen;
  if (!(await saveWatchCache(value)) && gen === flushGen) cacheDirty = true;
}

// ---------- Conexión de la watchlist (con reintento si no hay red) ----------

let watchRetryTimer: ReturnType<typeof setTimeout> | null = null;
let watchRetryAttempt = 0;
let onlineBound = false;
/** Símbolos añadidos que aún no tienen ticker/sparkline pedidos (se piden al conseguir host). */
const pendingAdded = new Set<string>();

function scheduleWatchRetry() {
  if (watchRetryTimer) return;
  watchRetryTimer = setTimeout(() => {
    watchRetryTimer = null;
    void ensureWatchFeed();
  }, retryDelay(watchRetryAttempt++));
  if (!onlineBound && typeof window !== 'undefined') {
    onlineBound = true;
    window.addEventListener('online', () => {
      if (!watchRetryTimer) return;
      clearTimeout(watchRetryTimer);
      watchRetryTimer = null;
      void ensureWatchFeed();
    });
  }
}

/**
 * Favoritos de bolsa y divisas (ids `US:AAPL`, `FX:EUR/USD`): no tienen precio al momento (plan gratuito);
 * la fila enseña el último precio conocido (de cuando se abrió su gráfico), guardado en la misma caché.
 */
const otherWatched = new Set<string>();

/** Todos los favoritos: los de Binance al WebSocket; el resto, a la caché de último precio. */
export function setWatchedMarkets(ids: readonly string[]) {
  const binance: string[] = [];
  otherWatched.clear();
  for (const id of ids) {
    const i = id.indexOf(':');
    const exchange = i < 0 ? 'BINANCE' : id.slice(0, i);
    if (exchange === 'BINANCE') binance.push(id.slice(i + 1));
    else otherWatched.add(id);
  }
  setWatched(binance);
}

/** Precio de bolsa/divisas recién consultado (desde el gráfico abierto): fila al día y a la caché. */
export function applyExternalTicker(id: string, t: Ticker24h) {
  // Con su hora siempre: la fila no se actualiza sola (plan gratuito), así que nunca debe parecer "de ahora".
  const now = Date.now();
  marketBoard.patch(id, { ticker: t, savedAt: now });
  liveAt.set(id, now);
  if (otherWatched.has(id)) cacheDirty = true;
}

/** Fija los símbolos de Binance vigilados. */
export function setWatched(symbols: readonly string[]) {
  const next = new Set(symbols);
  for (const s of next) if (!watched.has(s)) pendingAdded.add(s);
  watched.clear();
  for (const s of next) watched.add(s);
  void ensureWatchFeed();
}

/** Conecta (o actualiza) el WS de la watchlist. Un único bucle de reintento aunque se llame muchas veces. */
async function ensureWatchFeed() {
  let h: BinanceHost;
  try {
    h = await host();
    // Si mientras se esperaba llegó un cambio de host, el aviso ya cambió `hostPromise`: usar el nuevo.
    const latest = await host();
    if (latest.id !== h.id) h = latest;
  } catch {
    set({ watchStatus: 'offline' });
    scheduleWatchRetry();
    return;
  }
  watchRetryAttempt = 0;
  if (watchRetryTimer) {
    clearTimeout(watchRetryTimer);
    watchRetryTimer = null;
  }
  cacheHostId = h.id;
  const added = [...pendingAdded].filter((s) => watched.has(s));
  pendingAdded.clear();

  for (const s of added) {
    const meta = getSymbolMeta(s);
    if (meta) marketBoard.patch(s, { meta });
  }

  if (feed && feedHostId !== h.id) {
    feed.stop();
    feed = null;
  }
  if (!feed) {
    feedHostId = h.id;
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
  // El host se lee en cada vuelta (puede haber cambiado).
  refreshTimer ??= setInterval(() => {
    void host()
      .then((cur) => queueSparks(cur, watched))
      .catch(() => {});
  }, SPARK_TTL_MS);
  set({ source: h.label });
}
