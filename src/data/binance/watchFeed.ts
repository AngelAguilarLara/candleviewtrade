import type { ConnectionStatus, Ticker24h } from '../../core/types';
import { ReconnectingSocket } from '../socket/ReconnectingSocket';
import type { BinanceHost } from './hosts';
import { parseMiniTicker, type WsMiniTicker } from './mapping';

export interface WatchFeedHandlers {
  onTicker: (symbol: string, t: Ticker24h) => void;
  onStatus?: (s: ConnectionStatus) => void;
  /** Tras reconectar o volver de segundo plano: refrescar por REST lo que se haya perdido. */
  onResume?: () => void;
}

/**
 * Precios en vivo de la watchlist: una conexión con `<sym>@miniTicker` por símbolo
 * (mucho menos tráfico que `!miniTicker@arr`, que trae todo el mercado cada segundo).
 * Al cambiar la lista se reconecta con la nueva URL, agrupando cambios seguidos.
 */
export class WatchFeed {
  private socket: ReconnectingSocket | null = null;
  private symbols: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(
    private readonly host: BinanceHost,
    private readonly h: WatchFeedHandlers,
    private readonly debounceMs = 600,
  ) {}

  setSymbols(symbols: readonly string[]) {
    const next = [...new Set(symbols)].sort();
    if (next.join() === this.symbols.join()) return;
    this.symbols = next;
    if (this.timer) clearTimeout(this.timer);
    // La primera conexión es inmediata; los cambios posteriores se agrupan.
    const delay = this.socket ? this.debounceMs : 0;
    this.timer = setTimeout(() => this.connect(), delay);
  }

  private connect() {
    this.timer = null;
    if (this.stopped) return;
    this.socket?.close();
    this.socket = null;
    if (!this.symbols.length) return;
    const streams = this.symbols.map((s) => `${s.toLowerCase()}@miniTicker`).join('/');
    this.socket = new ReconnectingSocket({
      url: `${this.host.ws}/stream?streams=${streams}`,
      onMessage: (raw) => this.onMessage(raw),
      onState: (st) => {
        if (st === 'open') this.h.onStatus?.('live');
        else if (st === 'reconnecting') this.h.onStatus?.('reconnecting');
        else if (st === 'connecting') this.h.onStatus?.('connecting');
      },
      onResume: () => this.h.onResume?.(),
      // Un miniTicker solo llega si el precio cambia: con símbolos poco activos hay silencios largos.
      staleMs: 60_000,
    });
  }

  private onMessage(raw: string) {
    try {
      const msg = JSON.parse(raw) as { data?: { e?: string; s?: string } & WsMiniTicker };
      const d = msg.data;
      if (d?.e === '24hrMiniTicker' && d.s) this.h.onTicker(d.s, parseMiniTicker(d));
    } catch {
      /* mensaje no válido */
    }
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.socket?.close();
    this.socket = null;
  }
}
