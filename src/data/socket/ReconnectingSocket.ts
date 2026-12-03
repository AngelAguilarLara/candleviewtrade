export type SocketState = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface ReconnectingSocketOptions {
  url: string;
  onMessage: (data: string) => void;
  onState?: (state: SocketState) => void;
  /** Se llama al reabrir tras un corte o al volver de segundo plano: momento de rellenar huecos. */
  onResume?: () => void;
  /** Sin mensajes durante este tiempo → se da por muerto y se reconecta. */
  staleMs?: number;
  maxDelayMs?: number;
  WebSocketImpl?: typeof WebSocket;
}

/** Retardo con backoff exponencial y jitter: base·2^intento, máx. maxDelay, entre 50 % y 100 %. */
export function backoffDelay(attempt: number, maxDelayMs = 30000, random = Math.random): number {
  const raw = Math.min(maxDelayMs, 500 * 2 ** attempt);
  return Math.round(raw * (0.5 + random() * 0.5));
}

/** WebSocket con reconexión, vigilante de inactividad y reanudación al volver a la pestaña. */
export class ReconnectingSocket {
  private ws: WebSocket | null = null;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;
  private closedByUser = false;
  private hadConnection = false;
  private lastMessageAt = 0;
  private readonly opts: Required<Omit<ReconnectingSocketOptions, 'onState' | 'onResume'>> &
    Pick<ReconnectingSocketOptions, 'onState' | 'onResume'>;

  constructor(opts: ReconnectingSocketOptions) {
    this.opts = {
      staleMs: 15000,
      maxDelayMs: 30000,
      WebSocketImpl: globalThis.WebSocket,
      ...opts,
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility);
      window.addEventListener('online', this.onVisibility);
    }
    this.connect();
  }

  private setState(s: SocketState) {
    this.opts.onState?.(s);
  }

  private connect() {
    // Puede que se haya cerrado a propósito mientras esperaba (p. ej. desde un aviso de onState).
    if (this.closedByUser) return;
    this.clearTimers();
    this.setState(this.hadConnection ? 'reconnecting' : 'connecting');
    const ws = new this.opts.WebSocketImpl(this.opts.url);
    this.ws = ws;
    // También vigila el apretón de manos: si se queda colgado (redes móviles, portales cautivos) se reintenta.
    this.armStale();
    ws.onopen = () => {
      if (this.ws !== ws) return;
      const resumed = this.hadConnection;
      this.attempt = 0;
      this.hadConnection = true;
      this.setState('open');
      this.armStale();
      if (resumed) this.opts.onResume?.();
    };
    ws.onmessage = (ev: MessageEvent) => {
      if (this.ws !== ws) return;
      this.lastMessageAt = Date.now();
      this.armStale();
      this.opts.onMessage(String(ev.data));
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.scheduleReconnect();
    };
    ws.onerror = () => {
      /* onclose se encarga */
    };
  }

  private armStale() {
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.staleTimer = setTimeout(() => this.forceReconnect(), this.opts.staleMs);
  }

  private scheduleReconnect() {
    if (this.closedByUser) return;
    this.clearTimers();
    this.setState('reconnecting');
    if (this.closedByUser) return; // quien escucha onState lo ha cerrado
    const delay = backoffDelay(this.attempt++, this.opts.maxDelayMs);
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  /** Cierra el socket actual y vuelve a conectar ya. */
  forceReconnect() {
    if (this.closedByUser) return;
    this.hadConnection = true;
    this.dropSocket();
    this.attempt = 0;
    this.connect();
  }

  private onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (this.closedByUser) return;
    // Tras suspender la página (iOS), un socket muerto puede seguir diciendo OPEN:
    // si hace demasiado que no llega nada, se reconecta en vez de fiarse.
    const open = this.ws && this.ws.readyState === this.opts.WebSocketImpl.OPEN;
    const fresh = Date.now() - this.lastMessageAt < this.opts.staleMs;
    if (open && fresh) this.opts.onResume?.();
    else this.forceReconnect();
  };

  private dropSocket() {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      try {
        ws.close();
      } catch {
        /* nada */
      }
    }
  }

  private clearTimers() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.retryTimer = this.staleTimer = null;
  }

  /** Envía un mensaje si la conexión está abierta (si no, false: quien llama lo repite al abrir). */
  send(data: string): boolean {
    const ws = this.ws;
    if (!ws || ws.readyState !== this.opts.WebSocketImpl.OPEN) return false;
    try {
      ws.send(data);
      return true;
    } catch {
      return false;
    }
  }

  close() {
    this.closedByUser = true;
    this.clearTimers();
    this.dropSocket();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
      window.removeEventListener('online', this.onVisibility);
    }
    this.setState('closed');
  }
}
