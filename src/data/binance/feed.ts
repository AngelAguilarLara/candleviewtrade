import type { Candle, ConnectionStatus, SymbolMeta, Ticker24h, Timeframe } from '../../core/types';
import { timeframeSeconds } from '../../core/types';
import { readSeries, seriesKey, type CachedSeries } from '../cache/db';
import { ReconnectingSocket } from '../socket/ReconnectingSocket';
import { catchUp, validCandles } from './catchUp';
import { forgetBinanceHost, resolveBinanceHost, type BinanceHost } from './hosts';
import { mergeTrade, parseTicker, parseWsKline, type WsKline, type WsTicker } from './mapping';
import { BinanceHttpError, fetchKlines, fetchSymbolMeta, fetchTicker24h } from './rest';

export interface FeedHandlers {
  onSource?: (host: BinanceHost) => void;
  onMeta?: (meta: SymbolMeta) => void;
  /**
   * Histórico completo. `stale`: viene de la caché local (se pinta al instante y luego se pone al día);
   * `savedAt` es cuándo se guardó.
   */
  onHistory?: (candles: Candle[], info: { stale: boolean; savedAt?: number }) => void;
  /** Velas nuevas o actualizadas, en orden temporal (vivo o puesta al día). */
  onCandles?: (candles: Candle[]) => void;
  onTicker?: (t: Ticker24h) => void;
  onStatus?: (s: ConnectionStatus) => void;
  /** Los datos mostrados ya están al día con la red. */
  onFresh?: () => void;
  /** Error SIN nada que mostrar (si hay caché, solo se marca "sin conexión" y se reintenta). */
  onError?: (message: string) => void;
}

/** Dependencias inyectables (tests). */
export interface FeedDeps {
  readCache: (key: string) => Promise<CachedSeries | null>;
  resolveHost: () => Promise<BinanceHost>;
  forgetHost: () => void;
  fetchKlines: typeof fetchKlines;
  fetchMeta: typeof fetchSymbolMeta;
  fetchTicker: typeof fetchTicker24h;
  WebSocketImpl?: typeof WebSocket;
  isOnline: () => boolean;
}

const defaultDeps: FeedDeps = {
  readCache: readSeries,
  resolveHost: () => resolveBinanceHost(),
  forgetHost: forgetBinanceHost,
  fetchKlines,
  fetchMeta: fetchSymbolMeta,
  fetchTicker: fetchTicker24h,
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
};

/** Tope de tiempo para cargar/poner al día al conectar (incluye hasta 5 páginas de catch-up). */
export const CONNECT_TIMEOUT_MS = 20_000;

/**
 * `signal` que además se aborta pasado `ms` con un error `TimeoutError`.
 * (Sin `AbortSignal.any`/`timeout`: no están en Safari < 17.4 y no respetan los temporizadores falsos de los tests.)
 */
export function withTimeout(signal: AbortSignal, ms: number): AbortSignal {
  const c = new AbortController();
  const onAbort = () => {
    clearTimeout(t);
    c.abort(signal.reason);
  };
  const t = setTimeout(() => {
    signal.removeEventListener('abort', onAbort);
    c.abort(new DOMException('Tiempo de espera agotado', 'TimeoutError'));
  }, ms);
  if (signal.aborted) onAbort();
  else signal.addEventListener('abort', onAbort, { once: true });
  return c.signal;
}

function isTimeout(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: string }).name === 'TimeoutError';
}

/** Fallos de red seguidos (con conexión) tras los que se vuelve a elegir host. */
export const NET_FAILURES_TO_FORGET = 3;

export const UNAVAILABLE_TEXT = 'Este mercado ya no está disponible en Binance (puede que lo hayan retirado).';

/** Texto llano para quien no tiene nada que ver en pantalla (nunca la URL ni el código en crudo). */
export function errorText(err: unknown): string {
  if (err instanceof BinanceHttpError) {
    if (err.rateLimited) return 'Binance pide esperar un momento por exceso de consultas. Se reintentará solo.';
    return `Binance no responde bien ahora mismo (error ${err.status}). Se reintentará solo.`;
  }
  return 'No se pudo conectar con Binance. Se reintentará solo en cuanto haya conexión.';
}

/** Espera entre reintentos sin red: 2 s, 4 s, 8 s… hasta 30 s, con jitter. */
export function retryDelay(attempt: number, random = Math.random): number {
  return Math.round(Math.min(30_000, 2000 * 2 ** attempt) * (0.5 + random() * 0.5));
}

type StreamMsg =
  | { stream: string; data: { e: 'kline'; k: WsKline } }
  | { stream: string; data: { e: 'aggTrade'; p: string; q: string; T: number } }
  | { stream: string; data: { e: '24hrTicker' } & WsTicker };

/**
 * Mercado en vivo de un símbolo/temporalidad en Binance:
 * caché local → (red) puesta al día hacia delante → WebSocket (klines, operaciones y ticker).
 */
export class BinanceFeed {
  private socket: ReconnectingSocket | null = null;
  private host: BinanceHost | null = null;
  private current: Candle | null = null;
  private abort = new AbortController();
  private stopped = false;
  private readonly interval: number;
  private readonly d: FeedDeps;
  /** Host del que venía la caché (si no coincide, no se puede "poner al día": se recarga). */
  private cachedHostId: string | null = null;
  private hasData = false;
  private metaKnown: boolean;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryAttempt = 0;
  private connecting = false;
  /** Fallos de "red" seguidos con el dispositivo conectado. */
  private netFailures = 0;
  /** Host del último intento y si ya se volvió a sondear por un "mercado no existe" en Binance.US. */
  private triedHostId: string | null = null;
  private usRechecked = false;

  constructor(
    private readonly symbol: string,
    private readonly tf: Timeframe,
    private readonly h: FeedHandlers,
    /** Metadatos ya conocidos (del catálogo): se ahorra la petición de exchangeInfo. */
    private readonly knownMeta: SymbolMeta | null = null,
    deps: Partial<FeedDeps> = {},
  ) {
    this.d = { ...defaultDeps, ...deps };
    this.metaKnown = !!knownMeta;
    this.interval = timeframeSeconds(tf);
    if (typeof window !== 'undefined') window.addEventListener('online', this.onOnline);
    void this.start();
  }

  private async start() {
    this.h.onStatus?.('connecting');
    if (this.knownMeta) this.h.onMeta?.(this.knownMeta);
    // 1) Caché local: se pinta al instante (también sin red).
    const cached = await this.d.readCache(seriesKey('BINANCE', this.symbol, this.tf));
    if (this.stopped) return;
    if (cached && validCandles(cached.candles)) {
      this.cachedHostId = cached.hostId;
      if (!this.metaKnown && cached.meta) {
        this.metaKnown = true;
        this.h.onMeta?.(cached.meta);
      }
      this.current = cached.candles[cached.candles.length - 1];
      this.hasData = true;
      this.h.onHistory?.(cached.candles, { stale: true, savedAt: cached.savedAt });
    }
    // 2) Red.
    await this.connect();
  }

  private connect = async () => {
    if (this.stopped || this.connecting) return;
    this.connecting = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    try {
      const host = await this.d.resolveHost();
      if (this.stopped) return;
      this.triedHostId = host.id;
      this.h.onSource?.(host);
      // Con tope de tiempo: una petición colgada (wifi sin salida, portal cautivo) no deja el feed en "Conectando…".
      const signal = withTimeout(this.abort.signal, CONNECT_TIMEOUT_MS);

      const metaP = this.metaKnown ? null : this.d.fetchMeta(host, this.symbol, signal);
      metaP?.catch(() => {}); // evita "Uncaught (in promise)" si falla antes de esperarla
      if (this.current && this.cachedHostId === host.id) await this.catchUpFrom(host, this.current.time, signal);
      else await this.fullLoad(host, signal);
      if (this.stopped) return;
      // El host solo se da por bueno tras cargar bien (no mezclar velas de dos hosts en la misma serie).
      this.host = host;

      if (metaP) {
        const meta = await metaP;
        if (this.stopped) return;
        this.metaKnown = true;
        this.h.onMeta?.(meta);
      }
      // El ticker no es imprescindible: si falla, lo traerá el WS.
      void this.d
        .fetchTicker(host, this.symbol, signal)
        .then((t) => !this.stopped && this.emitTicker(t))
        .catch(() => {});

      this.retryAttempt = 0;
      this.netFailures = 0;
      this.h.onFresh?.();
      // 3) En vivo, solo con el hueco ya cerrado (si no, la vela en vivo quedaría tras un agujero).
      if (!this.socket) this.openSocket(host);
    } catch (err) {
      if (this.stopped) return;
      const http = err instanceof BinanceHttpError ? err : null;
      // Mercado que ya no existe (p. ej. un favorito retirado): reintentar no sirve.
      if (http?.badSymbol) {
        // En Binance.US faltan pares de binance.com: antes de darlo por retirado, volver a elegir host una vez.
        if (this.triedHostId === 'binance-us' && !this.usRechecked) {
          this.usRechecked = true;
          this.d.forgetHost();
          this.scheduleRetry();
          return;
        }
        this.h.onStatus?.('unavailable');
        this.h.onError?.(UNAVAILABLE_TEXT);
        return;
      }
      const network = err instanceof TypeError || isTimeout(err) || !this.d.isOnline();
      if (http?.rateLimited) {
        // Límite de Binance: el host sirve; esperar lo que pide.
        this.netFailures = 0;
      } else if (!network) {
        this.netFailures = 0;
        this.d.forgetHost();
      } else if (this.d.isOnline() && ++this.netFailures >= NET_FAILURES_TO_FORGET) {
        // "Error de red" seguido con conexión: puede ser un bloqueo por país (451 llega como error CORS opaco)
        // tras viajar o activar una VPN. Volver a elegir host.
        this.netFailures = 0;
        this.d.forgetHost();
      }
      this.h.onStatus?.('offline');
      if (!this.hasData) this.h.onError?.(errorText(err));
      // Retry-After casi nunca es legible (CORS no la expone): con límite, esperar al menos 1 min (418, 2 min)
      // para no convertir el aviso en un bloqueo más largo.
      const minWait = http?.rateLimited
        ? Math.max((http.retryAfter ?? 0) * 1000, http.status === 418 ? 120_000 : 60_000)
        : 0;
      this.scheduleRetry(minWait);
    } finally {
      this.connecting = false;
    }
  };

  private scheduleRetry(minDelay = 0) {
    if (this.stopped || this.retryTimer) return;
    const delay = Math.max(minDelay, retryDelay(this.retryAttempt++));
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, delay);
  }

  /** Al volver la red, reintentar ya (si estaba esperando). */
  private onOnline = () => {
    if (this.retryTimer) void this.connect();
  };

  /** Histórico desde cero (sin caché utilizable o hueco demasiado grande). */
  private async fullLoad(host: BinanceHost, signal: AbortSignal) {
    const candles = await this.d.fetchKlines(host, this.symbol, this.tf, { limit: 1000, signal });
    if (this.stopped) return;
    this.current = candles.at(-1) ?? null;
    this.hasData = this.hasData || candles.length > 0;
    this.cachedHostId = host.id;
    this.h.onHistory?.(candles, { stale: false });
  }

  /** Pone al día desde una vela conocida pidiendo páginas hacia delante. */
  private async catchUpFrom(host: BinanceHost, fromUtc: number, signal: AbortSignal) {
    const r = await catchUp(
      (startTime) => this.d.fetchKlines(host, this.symbol, this.tf, { startTime, limit: 1000, signal }),
      fromUtc,
    );
    if (this.stopped) return;
    if (r.kind === 'reload') return this.fullLoad(host, signal);
    const fresh = r.candles;
    // Mientras llegaba la respuesta el WS pudo seguir actualizando la vela en vivo:
    // no pisarla con una foto REST más antigua ni hacer retroceder `current`.
    const cur = this.current;
    if (cur) {
      const i = fresh.findIndex((c) => c.time === cur.time);
      if (i >= 0 && fresh[i].volume < cur.volume) fresh[i] = cur;
    }
    if (fresh.length) {
      const last = fresh[fresh.length - 1];
      if (!this.current || last.time >= this.current.time) this.current = last;
      this.h.onCandles?.(fresh);
    }
  }

  private openSocket(host: BinanceHost) {
    const s = this.symbol.toLowerCase();
    const streams = [`${s}@kline_${this.tf}`, `${s}@aggTrade`, `${s}@ticker`].join('/');
    this.socket = new ReconnectingSocket({
      url: `${host.ws}/stream?streams=${streams}`,
      onMessage: (raw) => this.onMessage(raw),
      onState: (st) => {
        if (st === 'open') this.h.onStatus?.('live');
        else if (st === 'reconnecting') this.h.onStatus?.('reconnecting');
        else if (st === 'connecting') this.h.onStatus?.('connecting');
      },
      onResume: () => void this.fillGap(),
      ...(this.d.WebSocketImpl ? { WebSocketImpl: this.d.WebSocketImpl } : {}),
    });
  }

  private onMessage(raw: string) {
    let msg: StreamMsg;
    try {
      msg = JSON.parse(raw) as StreamMsg;
    } catch {
      return;
    }
    const d = msg.data;
    if (d.e === 'kline') {
      const c = parseWsKline(d.k);
      if (!this.current || c.time >= this.current.time) {
        this.current = c;
        this.h.onCandles?.([c]);
      }
    } else if (d.e === 'aggTrade') {
      if (!this.current) return;
      const merged = mergeTrade(this.current, +d.p, +d.q, d.T, this.interval);
      if (merged) {
        this.current = merged;
        this.h.onCandles?.([merged]);
      }
    } else if (d.e === '24hrTicker') {
      this.emitTicker(parseTicker(d));
    }
  }

  /** Fin de ventana del último ticker emitido: una foto REST que llega tarde no pisa una más nueva del WS. */
  private tickerAt = 0;
  private emitTicker(t: Ticker24h) {
    if (t.closeTime !== undefined) {
      if (t.closeTime < this.tickerAt) return;
      this.tickerAt = t.closeTime;
    }
    this.h.onTicker?.(t);
  }

  /** Tras un corte o volver de segundo plano: poner al día sin perder el histórico cargado. */
  private async fillGap() {
    const host = this.host;
    if (!host || this.stopped) return;
    try {
      const signal = withTimeout(this.abort.signal, CONNECT_TIMEOUT_MS);
      if (this.current) await this.catchUpFrom(host, this.current.time, signal);
      else await this.fullLoad(host, signal);
      if (this.stopped) return;
      this.h.onFresh?.();
      this.emitTicker(await this.d.fetchTicker(host, this.symbol, signal));
    } catch {
      /* el siguiente mensaje en vivo corregirá */
    }
  }

  /** Velas anteriores a `beforeUtc` (segundos). Lista vacía = no hay más histórico. */
  async loadOlder(beforeUtc: number): Promise<Candle[]> {
    if (this.stopped) return [];
    // Sin host aún (sin red o conectando): error, no lista vacía, para que el gráfico reintente
    // en vez de dar el histórico por terminado.
    if (!this.host) throw new Error('Sin conexión');
    return this.d.fetchKlines(this.host, this.symbol, this.tf, {
      limit: 1000,
      endTime: beforeUtc * 1000 - 1,
      signal: this.abort.signal,
    });
  }

  /** Host actual (para guardar la caché con su origen). */
  get hostId(): string | null {
    return this.host?.id ?? this.cachedHostId;
  }

  stop() {
    this.stopped = true;
    this.abort.abort();
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (typeof window !== 'undefined') window.removeEventListener('online', this.onOnline);
    this.socket?.close();
    this.socket = null;
  }
}

