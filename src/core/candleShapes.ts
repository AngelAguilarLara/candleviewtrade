import type { Candle } from './types';

/**
 * Formas de vela con nombre (lecciones de «Leer velas»). Pura y sin React.
 *
 * - Solo velas CERRADAS (las mismas que la lectura): la forma no cambia con cada tick.
 * - Todo es relativo a las velas de alrededor (media de las `LOOKBACK` anteriores), así que vale
 *   igual en 1 minuto que en 1 semana y en cripto que en divisas.
 * - Orden fijo porque las reglas se solapan: envolvente → doji → martillo/estrella → peonza → grande.
 *   (Un doji libélula también cumple la regla del martillo; un doji también la de la peonza.)
 * - Martillo/estrella dependen de lo que pasó ANTES (velas i−1 frente a i−1−TREND_BARS), nunca de la propia.
 * - Ver docs/PROGRESO.md (2026-12-09) para el porqué de cada umbral.
 */

export type ShapeId =
  | 'grande'
  | 'doji'
  | 'peonza'
  | 'martillo'
  | 'colgado'
  | 'estrella'
  | 'invertido'
  | 'envolvente-sube'
  | 'envolvente-baja';

export type PriorMove = 'up' | 'down' | 'flat';

export interface ShapeHit {
  shape: ShapeId;
  /** Índice de la vela (la segunda, en la envolvente) dentro de las velas recibidas. */
  index: number;
  time: number;
  /** Cuerpo / recorrido (0–1). */
  bodyPct: number;
  /** Media de cuerpo / recorrido de las velas anteriores (0–1). */
  avgBodyPct: number;
  /** Cuerpo / cuerpo medio de las anteriores (×). */
  bodyX: number;
  /** Hacia dónde venía el precio antes de la vela. */
  prior: PriorMove;
}

/** Umbrales (exportados para los tests y para documentarlos en un solo sitio). */
export const S = {
  lookback: 14,
  trendBars: 5,
  /** Cuánto tiene que haberse movido antes (en recorridos medios) para hablar de caída o subida. */
  trendRanges: 1.5,
  dojiBody: 0.1,
  /** Un doji o una peonza solo cuentan si la vela se movió algo (no una raya en un rato muerto). */
  minRangeX: 0.5,
  /** Velas diminutas frente a las de alrededor, o de pocos "escalones" de precio: no se leen. */
  tinyRangeX: 0.3,
  minTicks: 5,
  hammerBody: 0.33,
  hammerWickX: 2,
  hammerOtherWick: 0.1,
  spinBody: 0.3,
  spinWick: 0.25,
  bigBodyX: 1.5,
  bigBodyPct: 0.6,
  smallBodyX: 0.5,
  /** Envolvente: la primera no puede ser una raya y la segunda tiene que taparla con margen (en cripto la
   *  apertura ≈ cierre anterior, y sin esto saldría a cada rato). */
  engulfPrevX: 0.3,
  engulfX: 1.2,
  /** Cuántas velas cerradas se miran hacia atrás para buscar ejemplos. */
  recent: 60,
} as const;

export interface ShapeOptions {
  /** Escalón mínimo de precio (tick). */
  minMove?: number;
  /** Duración real de la vela (bolsa: la última de la sesión es más corta). */
  durationOf?: (time: number) => number;
  /** Duración nominal (s). */
  intervalSec?: number;
}

const body = (c: Candle) => Math.abs(c.close - c.open);
const range = (c: Candle) => c.high - c.low;

/** Media de cuerpo, recorrido y cuerpo/recorrido de las `S.lookback` velas antes de `i`. */
function averages(cs: readonly Candle[], i: number) {
  let b = 0;
  let r = 0;
  let pct = 0;
  let n = 0;
  for (let j = i - S.lookback; j < i; j++) {
    const c = cs[j];
    const rg = range(c);
    b += body(c);
    r += rg;
    if (rg > 0) {
      pct += body(c) / rg;
      n++;
    }
  }
  return { body: b / S.lookback, range: r / S.lookback, pct: n ? pct / n : 0 };
}

function priorMove(cs: readonly Candle[], end: number, avgRange: number): PriorMove {
  const from = end - S.trendBars;
  if (from < 0) return 'flat';
  const d = cs[end].close - cs[from].close;
  if (d <= -S.trendRanges * avgRange) return 'down';
  if (d >= S.trendRanges * avgRange) return 'up';
  return 'flat';
}

/** ¿Se puede leer la forma de esta vela? (no plana, no diminuta, no recortada). */
function readable(c: Candle, avgRange: number, o: ShapeOptions): boolean {
  const rg = range(c);
  if (!(rg > 0) || !(avgRange > 0)) return false;
  if (rg < S.tinyRangeX * avgRange) return false;
  if (o.minMove && rg < S.minTicks * o.minMove) return false;
  return fullLength(c, o);
}

/** Bolsa intradía: la última vela de la sesión es más corta y parecería pequeña sin serlo. */
function fullLength(c: Candle, o: ShapeOptions): boolean {
  return !(o.durationOf && o.intervalSec && o.durationOf(c.time) < 0.9 * o.intervalSec);
}

/** Primera vela con historia suficiente para clasificarse. */
export const FIRST_INDEX = S.lookback + S.trendBars + 1;

/** Forma de la vela `i` (o de la pareja i−1, i), o null si no tiene una forma con nombre. */
export function classify(cs: readonly Candle[], i: number, o: ShapeOptions = {}): ShapeHit | null {
  if (i < FIRST_INDEX || i >= cs.length) return null;
  const c = cs[i];
  const avg = averages(cs, i);
  if (!readable(c, avg.range, o)) return null;
  const rg = range(c);
  const b = body(c);
  const top = Math.max(c.open, c.close);
  const bot = Math.min(c.open, c.close);
  const upper = c.high - top;
  const lower = bot - c.low;
  const hit = (shape: ShapeId, prior: PriorMove): ShapeHit => ({
    shape,
    index: i,
    time: c.time,
    bodyPct: b / rg,
    avgBodyPct: avg.pct,
    bodyX: avg.body > 0 ? b / avg.body : 0,
    prior,
  });

  // Envolvente: la anterior de color contrario y su cuerpo tapado por el de esta.
  const p = cs[i - 1];
  const pb = body(p);
  const pTop = Math.max(p.open, p.close);
  const pBot = Math.min(p.open, p.close);
  const opposite = (p.close > p.open && c.close < c.open) || (p.close < p.open && c.close > c.open);
  if (
    opposite &&
    fullLength(p, o) &&
    pb >= S.engulfPrevX * avg.body &&
    b >= S.engulfX * pb &&
    top >= pTop &&
    bot <= pBot
  ) {
    const before = priorMove(cs, i - 2, avg.range);
    const up = c.close > c.open;
    if (up && before === 'down') return hit('envolvente-sube', before);
    if (!up && before === 'up') return hit('envolvente-baja', before);
  }

  const before = priorMove(cs, i - 1, avg.range);
  if (b <= S.dojiBody * rg) return rg >= S.minRangeX * avg.range ? hit('doji', before) : null;

  if (b <= S.hammerBody * rg && lower >= S.hammerWickX * b && upper <= S.hammerOtherWick * rg) {
    if (before === 'down') return hit('martillo', before);
    if (before === 'up') return hit('colgado', before);
    return null;
  }
  if (b <= S.hammerBody * rg && upper >= S.hammerWickX * b && lower <= S.hammerOtherWick * rg) {
    if (before === 'up') return hit('estrella', before);
    if (before === 'down') return hit('invertido', before);
    return null;
  }
  if (b <= S.spinBody * rg && upper >= S.spinWick * rg && lower >= S.spinWick * rg && rg >= S.minRangeX * avg.range)
    return hit('peonza', before);
  if (avg.body > 0 && b >= S.bigBodyX * avg.body && b >= S.bigBodyPct * rg) return hit('grande', before);
  return null;
}

/** Formas con nombre en las últimas `S.recent` velas (la más reciente al final). */
export function findShapes(cs: readonly Candle[], o: ShapeOptions = {}): ShapeHit[] {
  const out: ShapeHit[] = [];
  for (let i = Math.max(FIRST_INDEX, cs.length - S.recent); i < cs.length; i++) {
    const h = classify(cs, i, o);
    if (h) out.push(h);
  }
  return out;
}

export type BodySize = 'grande' | 'normal' | 'pequeño';

/** Tamaño del cuerpo de la vela `i` frente a las anteriores (mismos cortes que `classify`). */
export function bodySize(
  cs: readonly Candle[],
  i: number,
  o: ShapeOptions = {},
): { size: BodySize; bodyX: number } | null {
  if (i < S.lookback || i >= cs.length) return null;
  const avg = averages(cs, i);
  // Mismo filtro que `classify`: ni velas planas, ni de pocos ticks, ni recortadas.
  if (!(avg.body > 0) || !readable(cs[i], avg.range, o)) return null;
  const x = body(cs[i]) / avg.body;
  return { size: x >= S.bigBodyX ? 'grande' : x <= S.smallBodyX ? 'pequeño' : 'normal', bodyX: x };
}
