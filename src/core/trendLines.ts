/**
 * Líneas inclinadas («de tendencia») que dibuja el usuario: dos puntos sobre velas reales. Lógica pura.
 *
 * - Cada punto es (inicio de la vela en s UTC, precio). Nunca un índice (la historia antigua que llega
 *   delante los desplaza) ni un tiempo del gráfico (van desplazados a la hora local).
 * - La recta va en el espacio de VELAS (índices lógicos), no de reloj: en bolsa y divisas las noches y
 *   los fines de semana no tienen velas, y medir por reloj doblaría la línea en cada hueco. Así la línea es
 *   recta tal como se ven las velas.
 * - Un punto de otra temporalidad cae dentro de la vela que lo contiene (con su fracción): la misma línea
 *   vale en 1 hora y en 1 día.
 */

export interface TrendPoint {
  /** Inicio (s UTC) de la vela. */
  t: number;
  price: number;
}

export interface TrendLine {
  id: string;
  /** a.t < b.t siempre. */
  a: TrendPoint;
  b: TrendPoint;
  createdAt: number;
}

/**
 * Índice lógico (con decimales) del instante `utc` entre las velas `times` (s UTC, en orden): la vela que
 * lo contiene más la fracción recorrida de `step`. Antes de la primera vela cargada: con `extrapolate`
 * (mercados 24/7, sin huecos) se cuenta hacia atrás a ritmo de `step`; si no, null (en bolsa o divisas
 * los huecos que no se ven doblarían la recta).
 */
export function logicalOf(
  times: readonly { time: number }[],
  utc: number,
  step: number,
  extrapolate = false,
): number | null {
  const n = times.length;
  if (!n || !(step > 0) || !Number.isFinite(utc)) return null;
  if (utc < times[0].time) return extrapolate ? (utc - times[0].time) / step : null;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid].time <= utc) lo = mid;
    else hi = mid - 1;
  }
  // Dentro de esa vela (un punto de 1 hora visto en velas de 1 día). Nunca llega a la vela siguiente.
  return lo + Math.min((utc - times[lo].time) / step, 0.999);
}

/** Precio de la recta que pasa por (la, pa) y (lb, pb) en el índice lógico `l`. */
export function priceAt(la: number, pa: number, lb: number, pb: number, l: number): number {
  if (lb === la) return pb;
  return pa + ((pb - pa) * (l - la)) / (lb - la);
}

export type TrendDir = 'sube' | 'baja';

export function trendDir(line: Pick<TrendLine, 'a' | 'b'>): TrendDir {
  return line.b.price >= line.a.price ? 'sube' : 'baja';
}

export const TREND_LABEL: Record<TrendDir, string> = { sube: 'Línea que sube', baja: 'Línea que baja' };

/**
 * Los dos puntos en orden de tiempo, o null si son de la misma vela (no hay recta). Sirve tanto al
 * poner la línea como al mover uno de sus extremos (si cruza al otro, se intercambian).
 */
export function orderPoints(p: TrendPoint, q: TrendPoint): [TrendPoint, TrendPoint] | null {
  if (p.t === q.t) return null;
  return p.t < q.t ? [p, q] : [q, p];
}

/**
 * Distancia en píxeles del punto (px, py) al segmento (x1, y1)–(x2, y2). Con `extend`, la recta sigue
 * hacia la derecha a partir del segundo punto (como se dibuja: punteada).
 */
export function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extend = false,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  let t = len ? ((px - x1) * dx + (py - y1) * dy) / len : 0;
  t = Math.max(0, extend ? t : Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const okPoint = (p: unknown): p is TrendPoint => {
  const q = p as Partial<TrendPoint> | null;
  return (
    !!q &&
    typeof q.t === 'number' &&
    Number.isFinite(q.t) &&
    typeof q.price === 'number' &&
    Number.isFinite(q.price) &&
    q.price > 0
  );
};

/** Lista guardada válida (al leer de localStorage): puntos sanos y en orden, sin repetir id, como mucho `max`. */
export function validTrends(raw: unknown, max: number): TrendLine[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TrendLine[] = [];
  for (const r of raw as Partial<TrendLine>[]) {
    if (out.length >= max) break;
    if (!r || typeof r.id !== 'string' || seen.has(r.id) || !okPoint(r.a) || !okPoint(r.b)) continue;
    const ab = orderPoints(r.a, r.b);
    if (!ab) continue;
    seen.add(r.id);
    out.push({
      id: r.id,
      a: { t: ab[0].t, price: ab[0].price },
      b: { t: ab[1].t, price: ab[1].price },
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0,
    });
  }
  return out;
}
