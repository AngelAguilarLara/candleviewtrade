import type { Candle, ConnectionStatus, SymbolMeta, Ticker24h, Timeframe } from '../../core/types';
import { timeframeSeconds } from '../../core/types';
import { ReconnectingSocket } from '../socket/ReconnectingSocket';
import { forgetBinanceHost, resolveBinanceHost, type BinanceHost } from './hosts';
import { mergeTrade, parseMiniTicker, parseWsKline, type WsKline, type WsMiniTicker } from './mapping';
import { fetchKlines, fetchSymbolMeta, fetchTicker24h } from './rest';

export interface FeedHandlers {
  onSource?: (host: BinanceHost) => void;
  onMeta?: (meta: SymbolMeta) => void;
  /** Histórico completo (al empezar). */
  onHistory?: (candles: Candle[]) => void;
  /** Velas nuevas o actualizadas, en orden temporal (vivo o relleno de huecos). */
  onCandles?: (candles: Candle[]) => void;
  onTicker?: (t: Ticker24h) => void;
  onStatus?: (s: ConnectionStatus) => void;
  onError?: (message: string) => void;
}

type StreamMsg =
  | { stream: string; data: { e: 'kline'; k: WsKline } }
  | { stream: string; data: { e: 'aggTrade'; p: string; q: string; T: number } }
  | { stream: string; data: { e: '24hrMiniTicker' } & WsMiniTicker };

/** Mercado en vivo de un símbolo/temporalidad en Binance: histórico REST + klines, operaciones y ticker por WS. */
export class BinanceFeed {
  private socket: ReconnectingSocket | null = null;
  private host: BinanceHost | null = null;
  private current: Candle | null = null;
  private abort = new AbortController();
  private stopped = false;
  private readonly interval: number;

  constructor(
    private readonly symbol: string,
    private readonly tf: Timeframe,
    private readonly h: FeedHandlers,
    /** Metadatos ya conocidos (del catálogo): se ahorra la petición de exchangeInfo. */
    private readonly knownMeta: SymbolMeta | null = null,
  ) {
    this.interval = timeframeSeconds(tf);
    void this.start();
  }

  private async start() {
    this.h.onStatus?.('connecting');
    try {
      const host = await resolveBinanceHost();
      if (this.stopped) return;
      this.host = host;
      this.h.onSource?.(host);
      const signal = this.abort.signal;
      const [meta, candles, ticker] = await Promise.all([
        this.knownMeta ? Promise.resolve(this.knownMeta) : fetchSymbolMeta(host, this.symbol, signal),
        fetchKlines(host, this.symbol, this.tf, { limit: 1000, signal }),
        fetchTicker24h(host, this.symbol, signal),
      ]);
      if (this.stopped) return;
      this.h.onMeta?.(meta);
      this.current = candles.at(-1) ?? null;
      this.h.onHistory?.(candles);
      this.h.onTicker?.(ticker);
      this.openSocket(host);
    } catch (err) {
      if (this.stopped) return;
      forgetBinanceHost();
      this.h.onStatus?.('offline');
      this.h.onError?.(err instanceof Error ? err.message : String(err));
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

  /** Tras un corte o volver de segundo plano: recarga las últimas velas y añade lo que falte. */
  private async fillGap() {
    if (!this.host || this.stopped) return;
    try {
      const recent = await fetchKlines(this.host, this.symbol, this.tf, { limit: 300, signal: this.abort.signal });
      if (this.stopped || !recent.length) return;
      const cur = this.current;
      const from = cur?.time ?? 0;
      if (recent[0].time > from) {
        // El hueco es más largo que 300 velas: recarga completa del histórico.
        const full = await fetchKlines(this.host, this.symbol, this.tf, { limit: 1000, signal: this.abort.signal });
        if (this.stopped) return;
        this.current = full.at(-1) ?? null;
        this.h.onHistory?.(full);
      } else {
        const fresh = recent.filter((c) => c.time >= from);
        // Si la vela actual coincide, no pisar datos en vivo más recientes (aggTrade) con la foto REST.
        if (cur && fresh[0]?.time === cur.time && fresh[0].volume < cur.volume) fresh[0] = cur;
        if (fresh.length) {
          this.current = fresh.at(-1)!;
          this.h.onCandles?.(fresh);
        }
      }
      this.h.onTicker?.(await fetchTicker24h(this.host, this.symbol, this.abort.signal));
    } catch {
      /* el siguiente mensaje en vivo corregirá */
    }
  }

  /** Velas anteriores a `beforeUtc` (segundos). Lista vacía = no hay más histórico. */
  async loadOlder(beforeUtc: number): Promise<Candle[]> {
    if (!this.host || this.stopped) return [];
    return fetchKlines(this.host, this.symbol, this.tf, {
      limit: 1000,
      endTime: beforeUtc * 1000 - 1,
      signal: this.abort.signal,
    });
  }

  stop() {
    this.stopped = true;
    this.abort.abort();
    this.socket?.close();
    this.socket = null;
  }
}
