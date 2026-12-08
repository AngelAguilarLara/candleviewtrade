import { MARKET_PREFIX, type MarketKind } from '../../core/market';
import { fxClosedUtcDate, fxOpenWithin, fxTradingCandles, lastClose, marketStatus } from '../../core/marketHours';
import { OLDER_PAGE, timeframeSeconds, type Candle, type SymbolMeta, type Ticker24h, type Timeframe } from '../../core/types';
import { readSeries, seriesKey, type CachedSeries } from '../cache/db';
import { retryDelay, type FeedHandlers } from '../binance/feed';
import { validCandles } from '../binance/catchUp';
import { RESERVE, tdQuota } from './quota';
import { fetchTdQuote, fetchTdSeries, TdError, tdErrorText, tdPrecision, type TdSeries } from './twelveData';
import { finnhubSymbol, type FinnhubTrade } from './finnhub';
import { applyTd, applyTrade, emptyLive, type LiveState } from './liveMerge';

/**
 * Bolsa de EE. UU. y divisas con Twelve Data (plan gratuito: 8 consultas/min, 800/día).
 * Misma interfaz que BinanceFeed. NO hay precio al segundo: se consulta la vela actual cada cierto tiempo
 * (según las consultas que queden) y el estado es "delayed", nunca "live".
 *
 * Ahorro: con el mercado cerrado y una caché que ya incluye el cierre, 0 consultas.
 * Con caché (o tras un hueco: pestaña oculta, pausa, sin red), se pide desde la última vela guardada.
 */

export const TD_HOST_ID = 'twelvedata';
const FULL_LOAD = 1500;
/** Consultas por encima de la reserva que se dejan siempre libres para sondear. */
const OLDER_MARGIN = 20;
/** Sin tocar la app en este tiempo, se deja de consultar (se reanuda al tocar la app o la píldora). */
export const IDLE_PAUSE_MS = 10 * 60_000;
/** Tras el cierre del mercado, una última consulta para traer la vela final. */
const AFTER_CLOSE_MS = 60_000;

let lastInteraction = Date.now();
/** El usuario ha tocado la app (también para tests). */
export function noteInteraction(t = Date.now()) {
  lastInteraction = t;
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(ev, () => noteInteraction(), { passive: true });
}

export interface StockFeedDeps {
  readCache: (key: string) => Promise<CachedSeries | null>;
  fetchSeries: typeof fetchTdSeries;
  fetchQuote: typeof fetchTdQuote;
  now: () => number;
  quota: Pick<typeof tdQuota, 'pollIntervalMs' | 'remaining'>;
  isVisible: () => boolean;
  /**
   * Precio al segundo (Finnhub, clave opcional): acciones de EE. UU. y divisas (OANDA).
   * null = solo Twelve Data, como siempre.
   */
  live: { subscribe: (symbol: string, cb: (t: FinnhubTrade) => void) => () => void } | null;
}

const defaultDeps: StockFeedDeps = {
  readCache: readSeries,
  fetchSeries: fetchTdSeries,
  fetchQuote: fetchTdQuote,
  now: Date.now,
  quota: tdQuota,
  isVisible: () => typeof document === 'undefined' || document.visibilityState === 'visible',
  live: null,
};

/** Sin operaciones en este tiempo con la bolsa abierta: se vuelve a "Actualizado a las…". */
/** Velas de solape al poner al día desde la caché. */
const RELOAD_OVERLAP = 5;
export const LIVE_QUIET_MS = 60_000;
/** Divisas: pares con pocas cotizaciones (y el cambio de día, 21–22 h UTC) pueden pasar más de un minuto sin precio. */
export const LIVE_QUIET_FX_MS = 120_000;
/** Con precio al segundo, Twelve Data solo confirma velas: como mucho cada 5 min (ahorra consultas). */
export const LIVE_POLL_MS = 5 * 60_000;
const TICKER_EVERY_MS = 1000;

export interface StockFeedHandlers extends FeedHandlers {
  /** Mercado cerrado (con la próxima apertura), en pausa (con cómo reanudar) o consultando. */
  onMarket?: (s: { nextOpen: number | null; resume: (() => void) | null }) => void;
}

export class StockFeed {
  private stopped = false;
  private abort = new AbortController();
  private current: Candle | null = null;
  /** Hay velas que enseñar (de la caché o de la red). */
  private hasData = false;
  /** La carga/puesta al día con la red ha terminado bien al menos una vez. */
  private loaded = false;
  /** Hay una consulta en marcha (no lanzar otra). */
  private inFlight = false;
  /** Parado a propósito (pocas consultas, límite del día o error definitivo): no reanudar al volver a la pestaña. */
  private halted = false;
  /** Última consulta a la red que fue bien (ms). */
  private lastFetchAt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retryAttempt = 0;
  private ticker: Ticker24h | null = null;
  private metaSent = false;
  private readonly d: StockFeedDeps;
  private readonly prefix: string;
  private readonly tfSec: number;
  /** Precio al segundo: lo que se PINTA (el cursor de Twelve Data sigue siendo `current`). */
  private liveSt: LiveState = emptyLive();
  private unsubLive: (() => void) | null = null;
  private liveOn = false;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTickerAt = 0;
  private pollEveryMs = 60_000;

  constructor(
    private readonly kind: Exclude<MarketKind, 'crypto'>,
    private readonly symbol: string,
    private readonly tf: Timeframe,
    private readonly key: string,
    private readonly h: StockFeedHandlers,
    deps: Partial<StockFeedDeps> = {},
  ) {
    this.d = { ...defaultDeps, ...deps };
    this.prefix = MARKET_PREFIX[kind];
    this.tfSec = timeframeSeconds(tf);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisible);
    void this.start();
  }

  private async start() {
    this.h.onStatus?.('connecting');
    this.h.onSource?.({ id: TD_HOST_ID as never, label: 'Twelve Data', rest: '', ws: '' });
    let cached = await this.d.readCache(seriesKey(this.prefix, this.symbol, this.tf));
    if (this.stopped) return;
    // Copias guardadas antes de quitar las velas de divisas con el mercado cerrado.
    if (cached && this.kind === 'fx') {
      const candles = fxTradingCandles(cached.candles, this.tfSec);
      cached = candles.length ? { ...cached, candles } : null;
    }
    let cachedFresh = false;
    if (cached && validCandles(cached.candles)) {
      const last = cached.candles[cached.candles.length - 1];
      if (cached.meta) {
        // Cachés guardadas antes del arreglo de decimales (p. ej. "345,31000000"): se corrigen al leerlas.
        const precision = tdPrecision(this.kind, last.close, cached.meta.precision);
        this.sendMeta({ ...cached.meta, precision, minMove: 10 ** -precision });
      }
      this.current = last;
      this.hasData = true;
      const now = this.d.now();
      const lc = lastClose(this.kind, now);
      // Al día con el mercado cerrado: la última vela llega hasta el cierre y se guardó después.
      // (Guardar a las 17:00 lo que se consultó a las 14:00 no basta: por eso se mira la vela.)
      cachedFresh =
        !marketStatus(this.kind, now).open && lc !== null && (last.time + this.tfSec) * 1000 >= lc && cached.savedAt >= lc;
      this.h.onHistory?.(cached.candles, { stale: !cachedFresh, savedAt: cached.savedAt });
      if (cached.ticker) this.emitTicker(cached.ticker);
    }
    if (cachedFresh) {
      this.loaded = true;
      this.lastFetchAt = cached!.savedAt;
      this.h.onFresh?.();
      this.enterIdleState();
      return;
    }
    await this.load();
  }

  private sendMeta(meta: SymbolMeta) {
    this.metaSent = true;
    this.h.onMeta?.(meta);
  }

  private metaFrom(s: TdSeries): SymbolMeta {
    const [base, quote] = this.kind === 'fx' ? this.symbol.split('/') : [this.symbol, s.currency ?? 'USD'];
    return {
      symbol: this.symbol,
      base,
      quote: quote ?? '',
      precision: s.precision,
      minMove: 10 ** -s.precision,
      hasVolume: s.hasVolume,
    };
  }

  /** Carga (o pone al día desde la última vela) el histórico y el resumen de hoy: 2 consultas. */
  private async load() {
    if (this.stopped || this.inFlight) return;
    this.inFlight = true;
    const signal = this.abort.signal;
    try {
      const from = this.current;
      const s = await this.d.fetchSeries(this.key, this.symbol, this.kind, this.tf, {
        outputsize: FULL_LOAD,
        // Unas velas antes de la última que se ve: la última puede ser una abierta con el precio al
        // segundo que Twelve Data aún no tiene (y pedir solo desde ella no devolvería nada).
        ...(from ? { startDate: from.time - RELOAD_OVERLAP * this.tfSec } : {}),
        signal,
      });
      if (this.stopped) return;
      // Serie vacía (nada nuevo desde la caché): decimales según el último precio que se ve, no según 0.
      if (s.candles.length) this.sendMeta(this.metaFrom(s));
      else if (!this.metaSent) this.sendMeta(this.metaFrom({ ...s, precision: tdPrecision(this.kind, from?.close ?? 0, 0) }));
      // Divisas en 1 m: tras un fin de semana (más largo que la petición) la primera vela que llega es la de
      // la apertura. Si entre medias el mercado estuvo cerrado, no hay hueco real: se continúa la serie.
      const contiguous =
        !!from &&
        s.candles.length > 0 &&
        (s.candles[0].time <= from.time ||
          (this.kind === 'fx' && !fxOpenWithin((from.time + this.tfSec) * 1000, s.candles[0].time * 1000)));
      if (from && contiguous) {
        // Continúa la serie que ya se ve, sin hueco. `current` es el cursor de Twelve Data (su última
        // vela). Si la última que se ve es posterior (abierta con el precio al segundo), esa es la base del
        // precio al segundo, para que nada retroceda; y las velas de Twelve Data anteriores se emiten
        // todas: corrigen las provisionales (rellenos planos, vela en vivo sin volumen) guardadas en caché.
        const tdLast = s.candles[s.candles.length - 1];
        this.current = tdLast;
        if (from.time > tdLast.time) this.liveSt = { ...emptyLive(), candle: from };
        this.emitTd(s.candles);
      } else if (s.candles.length || !from) {
        this.current = s.candles.at(-1) ?? null;
        this.h.onHistory?.(s.candles, { stale: false });
        // Nueva base para el precio al segundo.
        // La mediana de precios se vacía: tras un hueco (fin de semana, noche) el nivel puede ser otro.
        this.liveSt = { ...emptyLive(), candle: this.current };
      }
      // Base del precio al segundo también cuando se continúa desde la caché (o no hubo nada nuevo).
      if (!this.liveSt.candle && this.current) this.liveSt = { ...this.liveSt, candle: this.current };
      this.hasData = this.hasData || s.candles.length > 0;
      if (!this.hasData) {
        this.h.onError?.('Twelve Data no tiene velas de este mercado en esta temporalidad.');
        this.halted = true;
        return;
      }
      // Resumen de hoy (cierre anterior, máx./mín.).
      try {
        const t = await this.d.fetchQuote(this.key, this.symbol, signal);
        // Con precio al segundo, el de /quote va con retraso: se conserva el último en vivo.
        if (t && !this.stopped) this.emitTicker(this.liveOn && this.ticker ? { ...t, last: this.ticker.last } : t);
      } catch {
        /* sin resumen: la cabecera muestra solo el precio */
      }
      if (this.stopped) return;
      this.loaded = true;
      this.lastFetchAt = this.d.now();
      this.retryAttempt = 0;
      this.h.onFresh?.();
      this.enterIdleState();
    } catch (e) {
      this.fail(e);
    } finally {
      this.inFlight = false;
    }
  }

  private emitTicker(t: Ticker24h) {
    this.ticker = t;
    this.h.onTicker?.(t);
  }

  /** Tras cargar: mercado cerrado → nada (salvo la vela final); abierto → consultar cada cierto tiempo. */
  private enterIdleState() {
    if (this.stopped) return;
    const now = this.d.now();
    const st = marketStatus(this.kind, now);
    if (!st.open) {
      const lc = lastClose(this.kind, now);
      // Acaba de cerrar y la última consulta fue antes del cierre: traer la vela final (1 vez).
      if (lc !== null && this.lastFetchAt < lc && !this.halted) {
        void this.load();
        return;
      }
      this.stopLive();
      this.h.onMarket?.({ nextOpen: st.next, resume: null });
      this.h.onStatus?.('closed');
      // Volver a mirar cuando abra (si la app sigue abierta).
      if (st.next) this.schedule(Math.max(1000, st.next - now + 5000), () => void this.load());
      return;
    }
    this.h.onMarket?.({ nextOpen: null, resume: null });
    this.h.onStatus?.(this.liveOn ? 'live' : 'delayed');
    this.startLive();
    this.scheduleNextPoll(st.next);
  }

  private scheduleNextPoll(closesAt: number | null) {
    const quotaEvery = this.d.quota.pollIntervalMs();
    if (quotaEvery === null) {
      // Quedan pocas consultas: se guardan para abrir gráficos. Con precio al segundo, este sigue,
      // pero al cierre hay que volver a mirar (vela final, dejar de seguir el precio).
      if (this.liveOn) {
        if (closesAt !== null) this.schedule(Math.max(1000, closesAt - this.d.now() + AFTER_CLOSE_MS), () => this.enterIdleState());
        return;
      }
      this.halted = true;
      this.pause();
      return;
    }
    const every = this.liveOn ? Math.max(quotaEvery, LIVE_POLL_MS) : quotaEvery;
    this.pollEveryMs = every;
    // Si cierra antes, consultar justo después del cierre (vela final).
    const untilClose = closesAt !== null ? closesAt - this.d.now() + AFTER_CLOSE_MS : Infinity;
    this.schedule(Math.min(every, Math.max(1000, untilClose)), () => void this.poll());
  }

  private pause() {
    this.stopLive();
    this.h.onMarket?.({ nextOpen: null, resume: this.resume });
    this.h.onStatus?.('paused');
  }

  private resume = () => {
    this.stopWaitingInteraction();
    this.halted = false;
    lastInteraction = this.d.now();
    void this.poll();
  };

  private waitingInteraction = false;
  private waitInteraction() {
    if (this.waitingInteraction || typeof window === 'undefined') return;
    this.waitingInteraction = true;
    window.addEventListener('pointerdown', this.resume);
    window.addEventListener('keydown', this.resume);
  }
  private stopWaitingInteraction() {
    if (!this.waitingInteraction) return;
    this.waitingInteraction = false;
    window.removeEventListener('pointerdown', this.resume);
    window.removeEventListener('keydown', this.resume);
  }

  /** Vela actual y la anterior (corrige su cierre): 1 consulta. Con un hueco, carga desde la última vela. */
  private async poll() {
    if (this.stopped || this.inFlight) return;
    if (!this.loaded) return this.load();
    const now = this.d.now();
    if (!marketStatus(this.kind, now).open) return this.enterIdleState();
    if (!this.d.isVisible()) return; // se reanuda en visibilitychange
    if (now - lastInteraction > IDLE_PAUSE_MS) {
      // Nadie mira: pausa, y se reanuda sola en cuanto se toque la app (o la píldora).
      this.pause();
      this.waitInteraction();
      return;
    }
    // Más de dos velas sin consultar (pestaña oculta, pausa, sin red): 2 velas dejarían un hueco.
    // (Con precio al segundo se consulta cada 5 min: el hueco se mide frente a ese ritmo.)
    const gapSec = this.liveOn ? Math.max(2 * this.tfSec, this.pollEveryMs / 1000 + this.tfSec) : 2 * this.tfSec;
    if (this.current && now / 1000 - this.current.time > gapSec) return this.load();
    this.inFlight = true;
    try {
      // Con precio al segundo se consulta menos a menudo: se piden todas las velas desde la última consulta.
      const outputsize = this.liveOn ? Math.min(30, Math.ceil(this.pollEveryMs / 1000 / this.tfSec) + 2) : 2;
      const s = await this.d.fetchSeries(this.key, this.symbol, this.kind, this.tf, { outputsize, signal: this.abort.signal });
      if (this.stopped) return;
      const fresh = s.candles.filter((c) => !this.current || c.time >= this.current.time);
      if (fresh.length) {
        this.current = fresh[fresh.length - 1];
        this.emitTd(fresh);
        if (this.ticker && !this.liveOn) {
          const last = this.current.close;
          this.emitTicker({ ...this.ticker, last, high: Math.max(this.ticker.high, last), low: Math.min(this.ticker.low, last) });
        }
      }
      this.lastFetchAt = this.d.now();
      this.retryAttempt = 0;
      this.inFlight = false;
      this.enterIdleState();
    } catch (e) {
      this.inFlight = false;
      this.fail(e);
    } finally {
      this.inFlight = false;
    }
  }

  private fail(e: unknown) {
    if (this.stopped || this.abort.signal.aborted) return;
    const again = () => void (this.loaded ? this.poll() : this.load());
    if (e instanceof TdError) {
      if (e.kind === 'minute') {
        // Límite del minuto: esperar y seguir (sin asustar).
        this.schedule(Math.max(e.waitMs, 2000), again);
        return;
      }
      if (e.kind === 'day') {
        // Hasta las 00:00 UTC: entonces se reanuda sola.
        this.halted = true;
        this.h.onMarket?.({ nextOpen: this.d.now() + e.waitMs, resume: null });
        this.h.onStatus?.('paused');
        if (!this.hasData) this.h.onError?.(tdErrorText(e));
        this.schedule(e.waitMs + 5000, () => {
          this.halted = false;
          again();
        });
        return;
      }
      if (e.kind !== 'network') {
        // Clave mala, mercado fuera del plan…: repetir no sirve.
        this.halted = true;
        this.h.onError?.(tdErrorText(e));
        return;
      }
    }
    // Sin red: reintentar con espera creciente (con la pestaña oculta, se espera a volver).
    // Si el precio al segundo sigue llegando, no hay "sin conexión" que contar.
    if (!this.liveOn) this.h.onStatus?.('offline');
    if (!this.hasData) this.h.onError?.(tdErrorText(e instanceof TdError ? e : new TdError('network', '')));
    this.schedule(retryDelay(this.retryAttempt++), () => {
      if (this.d.isVisible()) again();
    });
  }

  private schedule(ms: number, fn: () => void) {
    if (this.timer) clearTimeout(this.timer);
    // setTimeout no admite más de ~24,8 días; un fin de semana cabe de sobra.
    this.timer = setTimeout(() => {
      this.timer = null;
      fn();
    }, Math.min(ms, 2_000_000_000));
  }

  private onVisible = () => {
    if (this.stopped || this.halted || this.inFlight || !this.d.isVisible() || !this.hasData) return;
    // Al volver a la pestaña: si había una consulta pendiente (o se perdió con la pestaña oculta), hacerla ya.
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    void (this.loaded ? this.poll() : this.load());
  };

  // ---------------- precio al segundo (Finnhub)

  /** Velas de Twelve Data → pantalla, combinadas con el precio al segundo si lo hay. */
  private emitTd(candles: Candle[]) {
    if (!candles.length) return;
    if (!this.d.live) {
      this.h.onCandles?.(candles);
      return;
    }
    const r = applyTd(this.liveSt, candles, { kind: this.kind, intervalSec: this.tfSec, nowSec: this.d.now() / 1000 });
    this.liveSt = r.state;
    // Si las operaciones ya van por una vela posterior, que sea la última de lo emitido
    // (si no, la cabecera retrocedería a la vela corregida con el precio retrasado).
    const lastLive = r.state.candle;
    const emit = lastLive && r.emit.length && lastLive.time > r.emit[r.emit.length - 1].time ? [...r.emit, lastLive] : r.emit;
    this.h.onCandles?.(emit);
  }

  private startLive() {
    if (this.unsubLive || this.stopped || !this.d.live || !this.liveSt.candle) return;
    this.unsubLive = this.d.live.subscribe(finnhubSymbol(this.kind, this.symbol), this.onTrade);
  }

  /** Deja de seguir el precio al segundo. Solo apaga: el estado lo pone quien llama (cerrado, pausa, salir). */
  private stopLive() {
    this.unsubLive?.();
    this.unsubLive = null;
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = null;
    if (this.liveOn) {
      this.liveOn = false;
      if (!this.stopped) this.h.onSource?.({ id: TD_HOST_ID as never, label: 'Twelve Data', rest: '', ws: '' });
    }
  }

  private onTrade = (t: FinnhubTrade) => {
    if (this.stopped) return;
    const now = this.d.now();
    const r = applyTrade(this.liveSt, t, {
      kind: this.kind,
      intervalSec: this.tfSec,
      nowSec: now / 1000,
      isOpenAt: (x) => this.liveOpenAt(x),
      dayRange: this.ticker ? { low: this.ticker.low, high: this.ticker.high } : null,
    });
    this.liveSt = r.state;
    if (!r.emit) return;
    this.h.onCandles?.([...r.filled, r.emit]);
    if (this.ticker && now - this.lastTickerAt >= TICKER_EVERY_MS) {
      this.lastTickerAt = now;
      const last = r.emit.close;
      this.emitTicker({ ...this.ticker, last, high: Math.max(this.ticker.high, last), low: Math.min(this.ticker.low, last) });
    }
    if (this.liveOn) this.h.onStatus?.('live');
    else this.setLive(true);
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = setTimeout(() => {
      this.quietTimer = null;
      this.setLive(false);
    }, this.kind === 'fx' ? LIVE_QUIET_FX_MS : LIVE_QUIET_MS);
  };

  /**
   * ¿Vale un precio al segundo de este instante (s)? Mercado abierto y, en divisas con velas diarias
   * o semanales, nunca el domingo (UTC): esas horas antes del lunes irían a una vela de domingo que
   * Twelve Data no tiene, o a la semana anterior.
   */
  private liveOpenAt(x: number): boolean {
    if (!marketStatus(this.kind, x * 1000).open) return false;
    // Ni los días de mercado cerrado (25-dic, 1-ene entre semana: las horas de la reapertura caerían en
    // una vela diaria que Twelve Data no tiene, porque se quita).
    return !(this.kind === 'fx' && this.tfSec >= 86400 && (new Date(x * 1000).getUTCDay() === 0 || fxClosedUtcDate(x * 1000)));
  }

  /** "En vivo" solo mientras llegan operaciones aceptadas (nunca por tener la conexión abierta). */
  private setLive(on: boolean) {
    if (on === this.liveOn) return;
    this.liveOn = on;
    this.h.onSource?.({ id: TD_HOST_ID as never, label: on ? (this.kind === 'fx' ? 'Twelve Data · Finnhub (OANDA)' : 'Twelve Data · Finnhub') : 'Twelve Data', rest: '', ws: '' });
    if (this.stopped) return;
    const st = marketStatus(this.kind, this.d.now());
    if (!st.open) {
      // Se calló porque la bolsa ha cerrado: estado "cerrado", vela final y dejar de seguir el precio.
      if (!on && !this.inFlight) this.enterIdleState();
      return;
    }
    if (on) this.h.onStatus?.('live');
    else if (!this.halted) {
      this.h.onStatus?.('delayed');
      // Se calló el precio al segundo: volver YA al ritmo normal de Twelve Data (no esperar al de 5 min).
      if (!this.inFlight) this.scheduleNextPoll(st.next);
    }
  }

  /**
   * Velas anteriores a `beforeUtc` al arrastrar hacia la izquierda: 1 consulta por página de OLDER_PAGE.
   * Nunca toca la reserva para abrir gráficos: sin consultas de sobra falla (el gráfico reintenta más tarde).
   * Lista vacía = principio del histórico.
   */
  async loadOlder(beforeUtc: number): Promise<Candle[]> {
    if (this.stopped) return [];
    if (this.d.quota.remaining() <= RESERVE + OLDER_MARGIN) throw new TdError('day', 'Sin consultas de sobra para más historia');
    // Una de más: si Twelve Data incluye la vela de `end_date`, se descarta y la página sigue llena.
    let s;
    try {
      s = await this.d.fetchSeries(this.key, this.symbol, this.kind, this.tf, {
        outputsize: OLDER_PAGE + 1,
        endDate: beforeUtc,
        signal: this.abort.signal,
      });
    } catch (e) {
      // Antes de la primera vela Twelve Data contesta 404 "Data not found": es el principio del histórico
      // (el mercado existe: ya se cargaron sus velas). Como fallo se reintentaría sin fin, gastando consultas.
      if (e instanceof TdError && e.kind === 'notfound') return [];
      throw e;
    }
    return s.candles.filter((c) => c.time < beforeUtc).slice(-OLDER_PAGE);
  }

  get hostId(): string {
    return TD_HOST_ID;
  }

  stop() {
    this.stopped = true;
    this.stopLive();
    this.abort.abort();
    if (this.timer) clearTimeout(this.timer);
    this.stopWaitingInteraction();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisible);
  }
}
