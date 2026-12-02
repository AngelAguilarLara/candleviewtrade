import type { Candle } from '../../core/types';

export const PAGE = 1000;
export const MAX_PAGES = 5;

export type CatchUpResult =
  /** Velas desde la última conocida (incluida, actualizada) hasta el presente. */
  | { kind: 'append'; candles: Candle[] }
  /** El hueco es demasiado grande o no encaja: hay que recargar el histórico entero. */
  | { kind: 'reload' };

/**
 * Pone al día una serie desde la vela `fromUtc` (segundos) pidiendo páginas hacia delante
 * (`startTime`). Así no se pierde el histórico ya cargado (hacia atrás o desde la caché).
 * `fetchPage(startTimeMs)` devuelve hasta PAGE velas con apertura ≥ startTime.
 */
export async function catchUp(
  fetchPage: (startTimeMs: number) => Promise<Candle[]>,
  fromUtc: number,
  maxPages = MAX_PAGES,
): Promise<CatchUpResult> {
  const out: Candle[] = [];
  let start = fromUtc;
  for (let p = 0; p < maxPages; p++) {
    const page = await fetchPage(start * 1000);
    if (p === 0) {
      if (!page.length) return { kind: 'append', candles: [] };
      // La primera vela devuelta debe ser la que ya teníamos; si no, no encaja (p. ej. otro host).
      if (page[0].time !== fromUtc) return { kind: 'reload' };
    }
    const last = out.at(-1)?.time ?? -Infinity;
    for (const c of page) if (c.time > last) out.push(c);
    if (page.length < PAGE) return { kind: 'append', candles: out };
    start = page[page.length - 1].time;
  }
  return { kind: 'reload' };
}

/** Velas válidas para pintar: no vacías, números finitos y tiempos estrictamente crecientes. */
export function validCandles(candles: unknown): candles is Candle[] {
  if (!Array.isArray(candles) || !candles.length) return false;
  let prev = -Infinity;
  for (const c of candles as Candle[]) {
    if (!c || !Number.isFinite(c.time) || c.time <= prev) return false;
    if (![c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite)) return false;
    prev = c.time;
  }
  return true;
}
