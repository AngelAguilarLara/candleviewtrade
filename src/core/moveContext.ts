import type { Candle } from './types';

/**
 * "¿Es normal este movimiento?": compara cuánto se movió la última vela cerrada con lo que se suelen mover las
 * anteriores del mismo mercado y temporalidad. Solo compara tamaños: no inventa causas ni dice si seguirá.
 * Sin red: usa las velas que ya tiene el gráfico.
 */

export type MoveSize = 'calm' | 'normal' | 'big' | 'huge';

export interface MoveContext {
  /** Cambio de la última vela cerrada respecto al cierre anterior (0.012 = +1,2 %). */
  change: number;
  /** Movimiento típico (mediana del tamaño de los cambios anteriores, siempre ≥ 0). */
  typical: number;
  /** Parte de las velas anteriores que se movieron MENOS que esta (0–1). */
  rank: number;
  size: MoveSize;
  /** Cuántas velas anteriores se han comparado. */
  sample: number;
}

/** Mínimo de cambios anteriores para que la comparación tenga sentido. */
export const MOVE_MIN_SAMPLE = 30;
/** Máximo de cambios anteriores que se comparan (unas 200 velas: reciente, pero con suficiente historia). */
export const MOVE_MAX_SAMPLE = 200;

/** Cortes de `rank`: por debajo de 0,5 más tranquilo que la mitad; desde 0,8 grande; desde 0,95 muy poco habitual. */
export const MOVE_CUTS = { normal: 0.5, big: 0.8, huge: 0.95 } as const;

export function moveContext(closed: readonly Candle[]): MoveContext | null {
  const n = closed.length;
  if (n < MOVE_MIN_SAMPLE + 2) return null;
  const from = Math.max(1, n - 1 - MOVE_MAX_SAMPLE);
  const past: number[] = [];
  for (let i = from; i < n - 1; i++) {
    const prev = closed[i - 1].close;
    if (prev > 0) past.push(Math.abs(closed[i].close / prev - 1));
  }
  const prev = closed[n - 2].close;
  if (past.length < MOVE_MIN_SAMPLE || !(prev > 0)) return null;
  const change = closed[n - 1].close / prev - 1;
  const size = Math.abs(change);
  const sorted = [...past].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const typical = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const rank = past.filter((p) => p < size).length / past.length;
  return {
    change,
    typical,
    rank,
    size: rank >= MOVE_CUTS.huge ? 'huge' : rank >= MOVE_CUTS.big ? 'big' : rank >= MOVE_CUTS.normal ? 'normal' : 'calm',
    sample: past.length,
  };
}
