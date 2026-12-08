/** Encuadres de periodo ("Último mes", "Todo"). Sin lightweight-charts: se prueba aparte. */

export type ChartView = 'month' | 'all';

/** Días que enseña "Último mes". */
export const MONTH_DAYS = 30;

/**
 * Desde qué vela (índice lógico) encuadrar `view`, y si ya está (`done`) o faltan velas antiguas.
 * `times`: aperturas de las velas en segundos, en orden; `canLoadMore`: se pueden pedir velas anteriores.
 * Con velas por cargar se encuadra desde la primera (-1): el gráfico pide entonces la tanda anterior.
 */
export function viewRange(view: ChartView, times: readonly number[], canLoadMore: boolean): { from: number; done: boolean } {
  if (view === 'all' || !times.length) return { from: -1, done: !canLoadMore };
  const target = times[times.length - 1] - MONTH_DAYS * 86400;
  const idx = times.findIndex((t) => t >= target);
  if (idx > 0) return { from: idx, done: true };
  // La primera vela ya es del último mes: o no hay más historia (mercado nuevo) o falta por cargar.
  return canLoadMore ? { from: -1, done: false } : { from: 0, done: true };
}
