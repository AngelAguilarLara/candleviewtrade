import type { Candle } from '../../core/types';
import { candleStartAt, isCandleClosed } from '../../core/candleClosed';

/**
 * Fusión del PRECIO AL SEGUNDO (operaciones de Finnhub) con las velas de Twelve Data (bolsa de EE. UU.).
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
}

export const emptyLive = (): LiveState => ({ candle: null, recent: [], lastTradeMs: 0, traded: false, prev: null });

/** Margen para dar una vela por cerrada (las operaciones de su último segundo pueden llegar un poco tarde). */
export const CLOSE_MARGIN_SEC = 15;
const RECENT = 20;
const MAX_DEV = 0.01;
const WARMUP = 5;
const FUTURE_SEC = 5;

export interface TradeCtx {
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

/** Aplica una operación. `emit`: la vela en curso actualizada (o null si se descartó). */
export function applyTrade(st: LiveState, trade: { p: number; t: number }, ctx: TradeCtx): { state: LiveState; emit: Candle | null } {
  const none = { state: st, emit: null };
  const { p } = trade;
  const tSec = trade.t / 1000;
  if (!(p > 0) || !st.candle) return none;
  if (tSec > ctx.nowSec + FUTURE_SEC) return none;
  if (!ctx.isOpenAt(tSec)) return none;
  const start = candleStartAt('us', ctx.intervalSec, tSec);
  if (start === null || start < st.candle.time) return none;
  const nowStart = candleStartAt('us', ctx.intervalSec, ctx.nowSec);
  if (nowStart !== null && start > nowStart) return none;
  if (isCandleClosed('us', ctx.intervalSec, start, ctx.nowSec, CLOSE_MARGIN_SEC)) return none;
  // Precios raros (condiciones desconocidas, lotes sueltos, prints de ajuste).
  if (st.recent.length >= WARMUP) {
    const med = median(st.recent);
    if (Math.abs(p - med) / med > MAX_DEV) return none;
  } else if (ctx.dayRange && ctx.dayRange.low > 0 && (p < ctx.dayRange.low * 0.98 || p > ctx.dayRange.high * 1.02)) {
    return none;
  }
  const c = st.candle;
  // Solo se puede abrir la vela INMEDIATAMENTE siguiente: si faltan velas en medio (pestaña oculta,
  // corte de red, valor poco líquido), las trae Twelve Data; abrir una lejana dejaría un hueco que el
  // gráfico no puede rellenar.
  if (start !== c.time && start - c.time > ctx.intervalSec) return none;
  const recent = [...st.recent, p].slice(-RECENT);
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
      prev: opening ? (st.traded ? c : null) : st.prev,
    },
    emit: candle,
  };
}

/**
 * Llegan velas de Twelve Data (carga o sondeo). Devuelve las que hay que pintar:
 * las cerradas tal cual y la en curso combinada con las operaciones.
 */
export function applyTd(
  st: LiveState,
  tdCandles: readonly Candle[],
  ctx: { intervalSec: number; nowSec: number },
): { state: LiveState; emit: Candle[] } {
  let state = st;
  const emit: Candle[] = [];
  for (const c of tdCandles) {
    const live = state.candle;
    const closed = isCandleClosed('us', ctx.intervalSec, c.time, ctx.nowSec, CLOSE_MARGIN_SEC);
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
  return { state, emit };
}
