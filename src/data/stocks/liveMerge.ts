import type { Candle } from '../../core/types';
import { candleStartAt, isCandleClosed } from '../../core/candleClosed';
import type { MarketKind } from '../../core/market';

/** Mercados con precio al segundo por Finnhub: acciones de EE. UU. y divisas (OANDA). */
export type LiveKind = Exclude<MarketKind, 'crypto'>;

/**
 * Fusión del PRECIO AL SEGUNDO (operaciones de Finnhub) con las velas de Twelve Data (bolsa de EE. UU. y divisas).
 * Puro y sin temporizadores: se prueba con tablas.
 *
 * Reglas (crítica de la PR5b):
 *  - Las operaciones solo mueven la vela EN CURSO: máximo, mínimo y cierre. Nunca el volumen (el del
 *    plan gratuito no es el consolidado y se contaría dos veces): el volumen es siempre el de Twelve Data.
 *  - Twelve Data manda en las velas CERRADAS. En la vela en curso, máx./mín. de ambos y el cierre de las
 *    operaciones (Twelve Data llega con retraso: su cierre haría saltar el precio hacia atrás).
 *  - Se descartan operaciones: fuera de sesión (pre/post-market, también en 1D/1S), del futuro (reloj),
 *    de una vela ya cerrada (prints tardíos), de una vela posterior a la del reloj, y precios raros
 *    (a más de un 1 % de la mediana de las 20 últimas aceptadas; las 5 primeras, dentro del rango del día ±2 %).
 *  - Pero un salto REAL de más del 1 % (noticia, intervención en divisas) no puede dejar el precio bloqueado:
 *    5 precios rechazados seguidos y parecidos entre sí (±0,2 %) durante 3 s o más se aceptan como nuevo nivel,
 *    y un cierre de Twelve Data lejos de la mediana la reinicia.
 */

export interface LiveState {
  /** Vela en curso que se pinta (null hasta tener la base de Twelve Data). */
  candle: Candle | null;
  /** Precios aceptados recientes, para descartar los raros. */
  recent: number[];
  /** Hora (ms) de la última operación aceptada (0 = ninguna). */
  lastTradeMs: number;
  /** Hubo operaciones aceptadas en `candle`. */
  traded: boolean;
  /**
   * Vela en vivo anterior (con operaciones), por si Twelve Data la corrige estando aún dentro del margen
   * de cierre: así no se pierden su máx./mín./cierre en vivo.
   */
  prev: Candle | null;
  /** Últimos precios rechazados por raros, de la racha actual (para reconocer un salto real). */
  rejected: { p: number; t: number }[];
  /** Inicio (ms) de la racha de rechazos (0 = ninguna). Aparte: con mucho volumen, 5 rechazos llegan en < 3 s. */
  rejectedSince: number;
}

export const emptyLive = (): LiveState => ({ candle: null, recent: [], lastTradeMs: 0, traded: false, prev: null, rejected: [], rejectedSince: 0 });

/** Margen para dar una vela por cerrada (las operaciones de su último segundo pueden llegar un poco tarde). */
export const CLOSE_MARGIN_SEC = 15;
const RECENT = 20;
const MAX_DEV = 0.01;
const WARMUP = 5;
const FUTURE_SEC = 5;
/** Salto real: tantos rechazos seguidos, así de parecidos entre sí y durante al menos este tiempo. */
const JUMP_COUNT = 5;
const JUMP_SPREAD = 0.002;
const JUMP_MIN_MS = 3000;
/** Un hueco así entre rechazos corta la racha (4 rechazos a las 10:00 y 1 a las 10:30 no son un salto). */
const JUMP_GAP_MS = 60_000;

export interface TradeCtx {
  kind: LiveKind;
  intervalSec: number;
  nowSec: number;
  /** ¿Estaba abierta la bolsa en ese instante (s)? */
  isOpenAt: (tSec: number) => boolean;
  /** Rango del día (para las primeras operaciones, sin mediana aún). */
  dayRange?: { low: number; high: number } | null;
}

function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** ¿Los últimos rechazos son un salto real (bastantes, parecidos entre sí y sostenidos unos segundos)? */
function isRealJump(rej: readonly { p: number; t: number }[], since: number): boolean {
  if (rej.length < JUMP_COUNT) return false;
  const med = median(rej.map((r) => r.p));
  if (rej.some((r) => Math.abs(r.p - med) / med > JUMP_SPREAD)) return false;
  return rej[rej.length - 1].t - since >= JUMP_MIN_MS;
}

/** Como mucho tantas velas de relleno (intradía) entre la última conocida y la que abre una operación. */
export const MAX_FILL = 5;

/**
 * Velas que faltan entre `from` (exclusive) y `to` (exclusive), si son pocas, intradía y todas de mercado
 * abierto; null si no se pueden rellenar. Twelve Data va 1–2 min por detrás en 1m: sin esto, al recargar o
 * tras un sondeo el precio al segundo no podría abrir la vela actual hasta el siguiente sondeo.
 */
function gapStarts(from: number, to: number, ctx: TradeCtx): number[] | null {
  const n = Math.round((to - from) / ctx.intervalSec) - 1;
  if (n <= 0) return [];
  if (ctx.intervalSec >= 86400 || n > MAX_FILL) return null;
  const out: number[] = [];
  for (let k = 1; k <= n; k++) {
    const t = from + k * ctx.intervalSec;
    // Sin cruzar cierres (noche de la bolsa, fin de semana): ahí no hay velas.
    if (candleStartAt(ctx.kind, ctx.intervalSec, t) !== t || !ctx.isOpenAt(t)) return null;
    out.push(t);
  }
  return out;
}

/**
 * Aplica una operación. `emit`: la vela en curso actualizada (o null si se descartó). `filled`: velas
 * provisionales (planas, al cierre anterior, volumen 0) que faltaban antes de ella; Twelve Data las sustituye
 * en su siguiente consulta.
 */
export function applyTrade(
  st: LiveState,
  trade: { p: number; t: number },
  ctx: TradeCtx,
): { state: LiveState; emit: Candle | null; filled: Candle[] } {
  const none = { state: st, emit: null, filled: [] };
  const { p } = trade;
  const tSec = trade.t / 1000;
  if (!(p > 0) || !st.candle) return none;
  if (tSec > ctx.nowSec + FUTURE_SEC) return none;
  if (!ctx.isOpenAt(tSec)) return none;
  const start = candleStartAt(ctx.kind, ctx.intervalSec, tSec);
  if (start === null || start < st.candle.time) return none;
  const nowStart = candleStartAt(ctx.kind, ctx.intervalSec, ctx.nowSec);
  if (nowStart !== null && start > nowStart) return none;
  if (isCandleClosed(ctx.kind, ctx.intervalSec, start, ctx.nowSec, CLOSE_MARGIN_SEC)) return none;
  // Precios raros (condiciones desconocidas, lotes sueltos, prints de ajuste).
  let recentBase = st.recent;
  if (st.recent.length >= WARMUP) {
    const med = median(st.recent);
    if (Math.abs(p - med) / med > MAX_DEV) {
      const lastRej = st.rejected[st.rejected.length - 1];
      const fresh = !lastRej || trade.t - lastRej.t > JUMP_GAP_MS;
      const rejected = fresh ? [{ p, t: trade.t }] : [...st.rejected, { p, t: trade.t }].slice(-JUMP_COUNT);
      const rejectedSince = fresh ? trade.t : st.rejectedSince;
      if (!isRealJump(rejected, rejectedSince)) return { state: { ...st, rejected, rejectedSince }, emit: null, filled: [] };
      // Nuevo nivel de verdad: la mediana empieza desde esos precios.
      recentBase = rejected.slice(0, -1).map((r) => r.p);
    }
  } else if (ctx.dayRange && ctx.dayRange.low > 0 && (p < ctx.dayRange.low * 0.98 || p > ctx.dayRange.high * 1.02)) {
    return none;
  }
  const c = st.candle;
  // Abrir una vela lejana dejaría un hueco que el gráfico no puede rellenar después. Si faltan pocas
  // (Twelve Data va por detrás), se rellenan con velas provisionales; si faltan muchas o cruzan un cierre
  // (pestaña oculta mucho rato, noche), se espera a que las traiga Twelve Data.
  const gap = start === c.time ? [] : gapStarts(c.time, start, ctx);
  if (gap === null) return none;
  const filled = gap.map((t) => ({ time: t, open: c.close, high: c.close, low: c.close, close: c.close, volume: 0, provisional: true as const }));
  const recent = [...recentBase, p].slice(-RECENT);
  const opening = start !== c.time;
  const candle: Candle = opening
    ? { time: start, open: p, high: p, low: p, close: p, volume: 0 }
    : { ...c, high: Math.max(c.high, p), low: Math.min(c.low, p), close: p };
  return {
    state: {
      candle,
      recent,
      lastTradeMs: Math.max(st.lastTradeMs, trade.t),
      traded: true,
      // Con relleno, la vela anterior a la nueva es una provisional (sin operaciones): nada que conservar.
      prev: opening ? (st.traded && !filled.length ? c : null) : st.prev,
      rejected: [],
      rejectedSince: 0,
    },
    emit: candle,
    filled,
  };
}

/**
 * Llegan velas de Twelve Data (carga o sondeo). Devuelve las que hay que pintar:
 * las cerradas tal cual y la en curso combinada con las operaciones.
 */
export function applyTd(
  st: LiveState,
  tdCandles: readonly Candle[],
  ctx: { kind: LiveKind; intervalSec: number; nowSec: number },
): { state: LiveState; emit: Candle[] } {
  let state = st;
  const emit: Candle[] = [];
  for (const c of tdCandles) {
    const live = state.candle;
    const closed = isCandleClosed(ctx.kind, ctx.intervalSec, c.time, ctx.nowSec, CLOSE_MARGIN_SEC);
    let out = c;
    const mix = (x: Candle) => ({ ...c, high: Math.max(c.high, x.high), low: Math.min(c.low, x.low), close: x.close });
    if (live && c.time === live.time && !closed && state.traded) out = mix(live);
    // Vela anterior aún dentro del margen de cierre: sus operaciones siguen valiendo.
    else if (state.prev && c.time === state.prev.time && !closed) out = mix(state.prev);
    if (state.prev && c.time === state.prev.time && closed) state = { ...state, prev: null };
    emit.push(out);
    if (!live || c.time > live.time) state = { ...state, candle: out, traded: false, prev: null };
    else if (c.time === live.time) state = { ...state, candle: out, traded: closed ? false : state.traded };
    // c.time < live.time: corrección de una vela anterior (el WS ya abrió otra): la en curso no cambia.
  }
  // Si el último cierre de Twelve Data está lejos de la mediana (el precio saltó de verdad), reiniciarla:
  // si no, el filtro de precios raros rechazaría todos los precios nuevos.
  const lastTd = tdCandles[tdCandles.length - 1];
  if (lastTd && state.recent.length) {
    const med = median(state.recent);
    if (Math.abs(lastTd.close - med) / med > MAX_DEV) state = { ...state, recent: [lastTd.close], rejected: [], rejectedSince: 0 };
  }
  return { state, emit };
}
