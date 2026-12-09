/**
 * Líneas que dibuja el usuario sobre el gráfico: de momento, horizontales («techos» y «suelos»).
 * Lógica pura, sin React ni lightweight-charts.
 *
 * Una línea es solo un precio: se ve igual en todas las temporalidades del mismo mercado.
 * (Si una acción hace un "split", las líneas antiguas quedan a un precio que ya no corresponde.)
 */

export interface PriceLineDrawing {
  id: string;
  price: number;
  createdAt: number;
}

/** Por encima del precio actual: techo (donde podría frenarse al subir). Por debajo: suelo. */
export type LineSide = 'techo' | 'suelo';

export const MAX_LINES_PER_MARKET = 10;
export const MAX_LINES_TOTAL = 200;

/** Margen (fracción del precio) para no cambiar de nombre mientras el precio está encima de la línea. */
const SIDE_MARGIN = 0.0005;

/**
 * Techo o suelo según el precio actual. Con `prev` hay histéresis: solo cambia si el precio ha cruzado la
 * línea con algo de margen, para que el nombre no parpadee cuando el precio está justo en ella.
 */
export function lineSide(price: number, last: number, prev?: LineSide): LineSide {
  const margin = Math.abs(price) * SIDE_MARGIN;
  if (prev === 'techo' && last < price + margin) return 'techo';
  if (prev === 'suelo' && last > price - margin) return 'suelo';
  return price >= last ? 'techo' : 'suelo';
}

export const SIDE_LABEL: Record<LineSide, string> = { techo: 'Techo', suelo: 'Suelo' };

/**
 * Imán: de los candidatos (precio y su altura en píxeles), el más cercano a `y` si está a menos de `tolPx`.
 * Sirve para que la línea caiga justo en el máximo o el mínimo de una vela cercana.
 */
export function snapPrice(y: number, candidates: readonly { price: number; y: number | null }[], tolPx: number): number | null {
  let best: number | null = null;
  let bestD = tolPx;
  for (const c of candidates) {
    if (c.y === null || !Number.isFinite(c.price)) continue;
    const d = Math.abs(c.y - y);
    if (d <= bestD) {
      bestD = d;
      best = c.price;
    }
  }
  return best;
}

/** La línea más cercana a `y` (en píxeles) dentro de `tolPx`, o null. */
export function nearestLine(y: number, lines: readonly { id: string; y: number | null }[], tolPx: number): string | null {
  let best: string | null = null;
  let bestD = tolPx;
  for (const l of lines) {
    if (l.y === null) continue;
    const d = Math.abs(l.y - y);
    if (d <= bestD) {
      bestD = d;
      best = l.id;
    }
  }
  return best;
}

/** Paso de los botones ▲/▼: un 0,1 % del precio, como mínimo un "tick" del mercado. */
export function nudgeStep(price: number, precision: number): number {
  const tick = 10 ** -Math.max(0, precision);
  return Math.max(tick, Math.abs(price) * 0.001);
}

/**
 * Redondea a los decimales del mercado. Solo con `precision` conocida (la de ese mercado): con la de
 * otro, 1,08523 (euro-dólar) se quedaría en 1,09.
 */
export function roundPrice(price: number, precision: number | null): number {
  if (precision === null || !Number.isFinite(price)) return price;
  const f = 10 ** Math.max(0, Math.min(10, precision));
  return Math.round(price * f) / f;
}

/** Distancia en % desde el precio actual hasta la línea (positiva si la línea está por encima). */
export function distancePct(price: number, last: number): number {
  return last > 0 ? ((price - last) / last) * 100 : 0;
}

/** Lista guardada válida (al leer de localStorage): precios finitos y positivos, sin repetir id, como mucho el tope. */
export function validLines(raw: unknown): PriceLineDrawing[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PriceLineDrawing[] = [];
  for (const r of raw as Partial<PriceLineDrawing>[]) {
    if (!r || typeof r.id !== 'string' || seen.has(r.id)) continue;
    if (typeof r.price !== 'number' || !Number.isFinite(r.price) || r.price <= 0) continue;
    seen.add(r.id);
    out.push({ id: r.id, price: r.price, createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0 });
    if (out.length >= MAX_LINES_PER_MARKET) break;
  }
  return out;
}
