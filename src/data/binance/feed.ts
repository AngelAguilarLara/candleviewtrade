import type { Candle, ConnectionStatus, SymbolMeta, Ticker24h, Timeframe } from '../../core/types';
import { timeframeSeconds } from '../../core/types';
import { readSeries, seriesKey, type CachedSeries } from '../cache/db';
import { ReconnectingSocket } from '../socket/ReconnectingSocket';
import { catchUp, validCandles } from './catchUp';
import { forgetBinanceHost, resolveBinanceHost, type BinanceHost } from './hosts';
import { mergeTrade, parseMiniTicker, parseWsKline, type WsKline, type WsMiniTicker } from './mapping';
import { fetchKlines, fetchSymbolMeta, fetchTicker24h } from './rest';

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

/** Espera entre reintentos sin red: 2 s, 4 s, 8 s… hasta 30 s, con jitter. */
export function retryDelay(attempt: number, random = Math.random): number {
  return Math.round(Math.min(30_000, 2000 * 2 ** attempt) * (0.5 + random() * 0.5));
}

type StreamMsg =
  | { stream: string; data: { e: 'kline'; k: WsKline } }
  | { stream: string; data: { e: 'aggTrade'; p: string; q: string; T: number } }
  | { stream: string; data: { e: '24hrMiniTicker' } & WsMiniTicker };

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
      this.host = host;
      this.h.onSource?.(host);
      const signal = this.abort.signal;

      const metaP = this.metaKnown ? null : this.d.fetchMeta(host, this.symbol, signal);
      if (this.current && this.cachedHostId === host.id) await this.catchUpFrom(this.current.time);
      else await this.fullLoad();
      if (this.stopped) return;

      if (metaP) {
        const meta = await metaP;
        if (this.stopped) return;
        this.metaKnown = true;
        this.h.onMeta?.(meta);
      }
      // El ticker no es imprescindible: si falla, lo traerá el WS.
      void this.d
        .fetchTicker(host, this.symbol, signal)
        .then((t) => !this.stopped && this.h.onTicker?.(t))
        .catch(() => {});

      this.retryAttempt = 0;
      this.h.onFresh?.();
      // 3) En vivo, solo con el hueco ya cerrado (si no, la vela en vivo quedaría tras un agujero).
      if (!this.socket) this.openSocket(host);
    } catch (err) {
      if (this.stopped) return;
      // Sin red no se olvida el host (al volver la red seguirá siendo válido).
      const network = err instanceof TypeError || !this.d.isOnline();
      if (!network) this.d.forgetHost();
      this.h.onStatus?.('offline');
      if (!this.hasData) this.h.onError?.(err instanceof Error ? err.message : String(err));
      this.scheduleRetry();
    } finally {
      this.connecting = false;
    }
  };

  private scheduleRetry() {
    if (this.stopped || this.retryTimer) return;
    const delay = retryDelay(this.retryAttempt++);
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
  private async fullLoad() {
    const candles = await this.d.fetchKlines(this.host!, this.symbol, this.tf, { limit: 1000, signal: this.abort.signal });
    if (this.stopped) return;
    this.current = candles.at(-1) ?? null;
    this.hasData = this.hasData || candles.length > 0;
    this.cachedHostId = this.host!.id;
    this.h.onHistory?.(candles, { stale: false });
  }

  /** Pone al día desde una vela conocida pidiendo páginas hacia delante. */
  private async catchUpFrom(fromUtc: number) {
    const host = this.host!;
    const r = await catchUp(
      (startTime) => this.d.fetchKlines(host, this.symbol, this.tf, { startTime, limit: 1000, signal: this.abort.signal }),
      fromUtc,
    );
    if (this.stopped) return;
    if (r.kind === 'reload') return this.fullLoad();
    const fresh = r.candles;
    // No pisar la vela en vivo (aggTrade) con una foto REST más antigua de la misma vela.
    const cur = this.current;
    if (cur && fresh[0]?.time === cur.time && fresh[0].volume < cur.volume) fresh[0] = cur;
    if (fresh.length) {
      this.current = fresh[fresh.length - 1];
      this.h.onCandles?.(fresh);
    }
  }

  private openSocket(host: BinanceHost) {
    const s = this.symbol.toLowerCase();
    const streams = [`${s}@kline_${this.tf}`, `${s}@aggTrade`, `${s}@miniTicker`].join('/');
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
    } else if (d.e === '24hrMiniTicker') {
      this.h.onTicker?.(parseMiniTicker(d));
    }
  }

  /** Tras un corte o volver de segundo plano: poner al día sin perder el histórico cargado. */
  private async fillGap() {
    if (!this.host || this.stopped) return;
    try {
      if (this.current) await this.catchUpFrom(this.current.time);
      else await this.fullLoad();
      if (this.stopped) return;
      this.h.onFresh?.();
      this.h.onTicker?.(await this.d.fetchTicker(this.host, this.symbol, this.abort.signal));
    } catch {
      /* el siguiente mensaje en vivo corregirá */
    }
  }

  /** Velas anteriores a `beforeUtc` (segundos). Lista vacía = no hay más histórico. */
  async loadOlder(beforeUtc: number): Promise<Candle[]> {
    if (!this.host || this.stopped) return [];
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

