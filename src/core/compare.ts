import type { Candle, Timeframe } from './types';

/**
 * Comparar mercados: todos empiezan en 0 % para poder compararlos aunque sus precios sean muy distintos
 * (bitcoin a 50.000 y dogecoin a 0,05). Lógica pura.
 */
export type ComparePeriod = '1d' | '7d' | '30d' | '1y';

export const COMPARE_PERIODS: { id: ComparePeriod; label: string; tf: Timeframe; limit: number }[] = [
  { id: '1d', label: '1 día', tf: '15m', limit: 96 },
  { id: '7d', label: '7 días', tf: '1h', limit: 168 },
  { id: '30d', label: '30 días', tf: '4h', limit: 180 },
  { id: '1y', label: '1 año', tf: '1d', limit: 365 },
];

export const MAX_COMPARE = 4;

export interface ComparePoint {
  /** Inicio de la vela (s UTC). */
  time: number;
  /** Cambio desde el primer cierre (0.05 = +5 %). */
  pct: number;
}

/** Cambio de cada cierre respecto al primero. Vacío si no hay un primer precio válido. */
export function normalize(candles: readonly Candle[]): ComparePoint[] {
  const first = candles.find((c) => c.close > 0);
  if (!first) return [];
  const base = first.close;
  return candles.filter((c) => c.time >= first.time && c.close > 0).map((c) => ({ time: c.time, pct: c.close / base - 1 }));
}

/** Cambio total del periodo (el último punto). */
export function totalChange(points: readonly ComparePoint[]): number | null {
  return points.length ? points[points.length - 1].pct : null;
}

/**
 * Recorta todas las series al tramo común (desde el inicio más tardío): si una moneda empezó a cotizar hace
 * 3 días, compararla "en 30 días" con otra no sería justo. Después, cada una se vuelve a poner a 0 %.
 */
export function alignStarts(series: readonly (readonly Candle[])[]): Candle[][] {
  const starts = series.filter((s) => s.length).map((s) => s[0].time);
  if (!starts.length) return series.map(() => []);
  const from = Math.max(...starts);
  return series.map((s) => s.filter((c) => c.time >= from));
}
