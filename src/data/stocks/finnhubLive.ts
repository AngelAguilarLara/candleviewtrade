import { useSyncExternalStore } from 'react';
import { ReconnectingSocket, type SocketState } from '../socket/ReconnectingSocket';
import { FINNHUB_WS, parseFinnhubMessage, testFinnhubKey, type FinnhubKeyCheck, type FinnhubTrade } from './finnhub';

/**
 * UNA conexión al WebSocket de Finnhub para toda la pestaña (una clave solo admite una conexión).
 *
 *  - Suscripciones con contador: varios gráficos pueden pedir el mismo símbolo. La baja se retrasa 2 s
 *    (cambiar de 1h a 4h no debe desuscribir y volver a suscribir) y sin suscripciones se cierra a los 30 s.
 *  - Entre pestañas: candado (Web Locks) que la pestaña VISIBLE "roba"; al ocultarse se cierra y se suelta.
 *    Sin Web Locks (Safari antiguo) se conecta igualmente.
 *  - El navegador no deja ver el código HTTP del rechazo: tras 3 cierres seguidos sin llegar a abrir se
 *    pregunta a `/quote`: 401/403 → clave no válida (se para); 200 → la clave se usa en otro sitio (5 min).
 *  - La clave nunca sale en mensajes ni errores.
 */

export type FinnhubStatus =
  /** Sin clave o sin nada que seguir. */
  | 'off'
  | 'connecting'
  | 'open'
  /** La tiene otra pestaña de este navegador (o esta está oculta). */
  | 'other-tab'
  /** La clave se está usando en otro dispositivo o app. */
  | 'elsewhere'
  | 'invalid';

type TradeCb = (t: FinnhubTrade) => void;

interface LockManagerLike {
  request: (name: string, opts: { steal?: boolean }, cb: () => Promise<void>) => Promise<unknown>;
}

export interface FinnhubLiveDeps {
  WebSocketImpl?: typeof WebSocket;
  locks: LockManagerLike | null;
  testKey: (key: string) => Promise<FinnhubKeyCheck>;
  isVisible: () => boolean;
  /** Escucha cambios de visibilidad; devuelve cómo dejar de escuchar. */
  onVisibility: (cb: () => void) => () => void;
}

const LOCK = 'cvt:finnhub-ws';
const UNSUB_DELAY = 2000;
const IDLE_CLOSE = 30_000;
const FAILS_BEFORE_CHECK = 3;
const ELSEWHERE_RETRY = 5 * 60_000;
const CHECK_RETRY = 60_000;

const defaultDeps = (): FinnhubLiveDeps => ({
  locks: typeof navigator !== 'undefined' && 'locks' in navigator ? (navigator.locks as unknown as LockManagerLike) : null,
  testKey: (k) => testFinnhubKey(k),
  isVisible: () => typeof document === 'undefined' || document.visibilityState === 'visible',
  onVisibility: (cb) => {
    if (typeof document === 'undefined') return () => {};
    document.addEventListener('visibilitychange', cb);
    return () => document.removeEventListener('visibilitychange', cb);
  },
});

export class FinnhubLive {
  private key = '';
  private readonly subs = new Map<string, Set<TradeCb>>();
  private readonly unsubTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private socket: ReconnectingSocket | null = null;
  private status: FinnhubStatus = 'off';
  private readonly listeners = new Set<() => void>();
  private releaseLock: (() => void) | null = null;
  private acquiring = false;
  /** Generación de la petición del candado: las respuestas de peticiones viejas se ignoran. */
  private lockGen = 0;
  /** Comprobando la clave con /quote: no reconectar mientras tanto. */
  private diagnosing = false;
  private failsWithoutOpen = 0;
  private openedSinceFail = false;
  private blockedUntil = 0;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly d: FinnhubLiveDeps;
  private readonly offVisibility: () => void;

  constructor(deps: Partial<FinnhubLiveDeps> = {}) {
    this.d = { ...defaultDeps(), ...deps };
    this.offVisibility = this.d.onVisibility(() => this.onVisibility());
  }

  // ---------------- estado

  getStatus(): FinnhubStatus {
    return this.status;
  }

  subscribeStatus(l: () => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private setStatus(s: FinnhubStatus) {
    if (s === this.status) return;
    this.status = s;
    this.listeners.forEach((l) => l());
  }

  // ---------------- API

  /** Clave del usuario ('' = sin clave: se desconecta). */
  setKey(key: string) {
    if (key === this.key) return;
    this.key = key;
    this.blockedUntil = 0;
    this.failsWithoutOpen = 0;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.disconnect();
    this.setStatus('off');
    this.evaluate();
  }

  /** Recibe las operaciones de `symbol` (símbolo de Finnhub). Devuelve cómo dejar de recibirlas. */
  subscribe(symbol: string, cb: TradeCb): () => void {
    const pending = this.unsubTimers.get(symbol);
    if (pending) {
      clearTimeout(pending);
      this.unsubTimers.delete(symbol);
    }
    let set = this.subs.get(symbol);
    const isNew = !set;
    if (!set) this.subs.set(symbol, (set = new Set()));
    set.add(cb);
    if (isNew) this.sendSub(symbol, 'subscribe');
    this.evaluate();
    return () => {
      const cur = this.subs.get(symbol);
      if (!cur) return;
      cur.delete(cb);
      if (cur.size) return;
      this.unsubTimers.set(
        symbol,
        setTimeout(() => {
          this.unsubTimers.delete(symbol);
          if (this.subs.get(symbol)?.size) return;
          this.subs.delete(symbol);
          this.sendSub(symbol, 'unsubscribe');
          this.evaluate();
        }, UNSUB_DELAY),
      );
    };
  }

  dispose() {
    this.offVisibility();
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.disconnect();
    for (const t of this.unsubTimers.values()) clearTimeout(t);
    this.unsubTimers.clear();
    this.subs.clear();
  }

  // ---------------- conexión

  private sendSub(symbol: string, type: 'subscribe' | 'unsubscribe') {
    this.socket?.send(JSON.stringify({ type, symbol }));
  }

  /** `fromVisibility`: la pestaña acaba de ponerse a la vista (solo entonces se roba el candado a otra). */
  private evaluate(fromVisibility = false) {
    const want =
      !!this.key &&
      this.subs.size > 0 &&
      this.d.isVisible() &&
      !this.diagnosing &&
      this.status !== 'invalid' &&
      Date.now() >= this.blockedUntil;
    if (want) {
      if (this.idleTimer) clearTimeout(this.idleTimer);
      this.idleTimer = null;
      // Otra ventana visible se llevó la conexión: no quitársela en cada cambio de símbolo (ping-pong).
      if (this.status === 'other-tab' && !fromVisibility) return;
      if (!this.socket && !this.acquiring) this.acquire();
      return;
    }
    if (!this.socket && !this.acquiring) return;
    if (!this.subs.size && this.key && this.d.isVisible()) {
      // Sin nada que seguir: cerrar al rato (por si se vuelve a pedir enseguida).
      this.idleTimer ??= setTimeout(() => {
        this.idleTimer = null;
        if (!this.subs.size) {
          this.disconnect();
          this.setStatus('off');
        }
      }, IDLE_CLOSE);
      return;
    }
    this.disconnect();
  }

  private acquire() {
    const locks = this.d.locks;
    if (!locks) {
      this.connect();
      return;
    }
    this.acquiring = true;
    this.setStatus('connecting');
    const gen = ++this.lockGen;
    locks
      .request(LOCK, { steal: true }, () => {
        if (gen !== this.lockGen) return Promise.resolve(); // petición vieja: soltar ya
        this.acquiring = false;
        return new Promise<void>((resolve) => {
          this.releaseLock = resolve;
          // Puede que ya no haga falta (se ocultó la pestaña o se quitó la clave mientras tanto).
          if (!this.key || !this.subs.size || !this.d.isVisible()) this.disconnect();
          else this.connect();
        });
      })
      .catch((e: unknown) => {
        // Una petición vieja de ESTA pestaña (robada por la nueva) no debe tocar nada.
        if (gen !== this.lockGen) return;
        this.acquiring = false;
        if (e instanceof Error && e.name === 'AbortError') {
          // Otra pestaña (la visible) se ha llevado el candado: cerrar sin reintentar.
          this.releaseLock = null;
          this.dropSocket();
          this.setStatus('other-tab');
        } else {
          // El candado ha fallado por otro motivo: conectar sin él.
          this.connect();
        }
      });
  }

  private connect() {
    if (this.socket || !this.key) return;
    this.openedSinceFail = false;
    this.setStatus('connecting');
    this.socket = new ReconnectingSocket({
      url: `${FINNHUB_WS}?token=${encodeURIComponent(this.key)}`,
      staleMs: 60_000,
      onMessage: (raw) => this.onMessage(raw),
      onState: (st) => this.onSocketState(st),
      ...(this.d.WebSocketImpl ? { WebSocketImpl: this.d.WebSocketImpl } : {}),
    });
  }

  private onSocketState(st: SocketState) {
    if (st === 'open') {
      this.failsWithoutOpen = 0;
      this.openedSinceFail = true;
      this.setStatus('open');
      for (const sym of this.subs.keys()) this.sendSub(sym, 'subscribe');
    } else if (st === 'reconnecting') {
      if (!this.openedSinceFail) this.failsWithoutOpen++;
      this.openedSinceFail = false;
      this.setStatus('connecting');
      // Fuera del aviso de estado (diagnose cierra el socket que está avisando).
      if (this.failsWithoutOpen >= FAILS_BEFORE_CHECK && !this.diagnosing) setTimeout(() => void this.diagnose(), 0);
    }
  }

  /** Muchos cierres sin abrir: ¿clave mala o en uso en otro sitio? */
  private async diagnose() {
    if (this.diagnosing) return;
    this.diagnosing = true;
    const key = this.key;
    this.disconnect();
    this.failsWithoutOpen = 0;
    let r: FinnhubKeyCheck;
    try {
      r = await this.d.testKey(key);
    } catch {
      r = 'network';
    } finally {
      this.diagnosing = false;
    }
    if (key !== this.key) return; // la clave cambió mientras tanto
    this.disconnect(); // por si algo volvió a conectar mientras se comprobaba
    if (r === 'invalid') {
      this.setStatus('invalid');
      return;
    }
    const wait = r === 'ok' ? ELSEWHERE_RETRY : CHECK_RETRY;
    if (r === 'ok') this.setStatus('elsewhere');
    this.blockedUntil = Date.now() + wait;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.evaluate();
    }, wait + 50);
  }

  private onMessage(raw: string) {
    const m = parseFinnhubMessage(raw);
    if (m.type !== 'trade') return;
    for (const t of m.trades) {
      const set = this.subs.get(t.s);
      if (set) for (const cb of set) cb(t);
    }
  }

  private onVisibility() {
    if (this.d.isVisible()) {
      // La pestaña que se mira se queda con la conexión (roba el candado a la oculta).
      if (this.status === 'other-tab') this.setStatus('off');
      this.evaluate(true);
    } else if (this.socket || this.acquiring) {
      this.disconnect();
      this.setStatus('other-tab');
    }
  }

  private dropSocket() {
    this.socket?.close();
    this.socket = null;
  }

  private disconnect() {
    this.lockGen++; // una petición del candado aún pendiente ya no vale
    this.acquiring = false;
    this.dropSocket();
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const release = this.releaseLock;
    this.releaseLock = null;
    release?.();
  }
}

let shared: FinnhubLive | null = null;

/** Conexión compartida de la pestaña. */
export function finnhubLive(): FinnhubLive {
  shared ??= new FinnhubLive();
  return shared;
}

export function useFinnhubStatus(): FinnhubStatus {
  const live = finnhubLive();
  return useSyncExternalStore(
    (l) => live.subscribeStatus(l),
    () => live.getStatus(),
  );
}
