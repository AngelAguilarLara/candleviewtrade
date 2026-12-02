/**
 * Cálculos de estadísticas (puros, sin React). Una sola fórmula para la watchlist,
 * la cabecera y el panel: si no, el % podría diferir entre sitios.
 */

/** Cambio respecto a la apertura de las últimas 24 h. null si no hay apertura válida. */
export function change24h(price: number | null | undefined, open: number | null | undefined): { abs: number; pct: number } | null {
  if (price === null || price === undefined || !open || !Number.isFinite(price) || !Number.isFinite(open)) return null;
  const abs = price - open;
  return { abs, pct: abs / open };
}

/** Posición del precio en el rango [mín, máx] de 0 a 1 (acotada). Rango nulo → 0,5. */
export function rangePosition(price: number, low: number, high: number): number {
  if (!(high > low)) return 0.5;
  return Math.min(1, Math.max(0, (price - low) / (high - low)));
}

/** Diferencia del precio actual frente al precio medio ponderado (fracción). */
export function vwapDiff(price: number | null | undefined, vwap: number | null | undefined): number | null {
  if (price === null || price === undefined || !vwap) return null;
  return (price - vwap) / vwap;
}

const WEEK = 7 * 86400;
/** El 1/1/1970 fue jueves: las velas semanales de Binance empiezan el lunes 00:00 UTC (4 días después). */
const WEEK_OFFSET = 4 * 86400;

/**
 * Cierre (segundos UTC) de la vela en curso según el reloj, no según la última vela recibida
 * (en mercados poco activos la vela nueva puede tardar en llegar).
 */
export function candleCloseAt(nowSec: number, intervalSec: number): number {
  const offset = intervalSec === WEEK ? WEEK_OFFSET : 0;
  const start = Math.floor((nowSec - offset) / intervalSec) * intervalSec + offset;
  return start + intervalSec;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Cuenta atrás: "04:59", "03:12:09" o "2 d 04:12:09". Negativo → "00:00". */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d} d ${two(h)}:${two(m)}:${two(sec)}`;
  if (h > 0) return `${two(h)}:${two(m)}:${two(sec)}`;
  return `${two(m)}:${two(sec)}`;
}
