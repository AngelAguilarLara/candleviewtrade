import type { MarketKind } from './market';
import { usSession, nyParts } from './marketHours';

/**
 * Momento (s UTC) en que termina la vela que empieza en `time`.
 * - Cripto y divisas: `time + intervalo` (divisas: la semana termina antes, pero así es prudente).
 * - Bolsa intradía: velas ancladas a la apertura; la última de la sesión se recorta al cierre
 *   (la vela de 1 h de las 15:30 dura 30 min).
 * - Bolsa diaria/semanal: la fecha llega a medianoche UTC (Twelve Data con timezone=UTC);
 *   termina con el cierre de ese día, o del último día hábil de esa semana.
 */
export function candleEndsAt(kind: MarketKind, intervalSec: number, time: number): number {
  if (kind !== 'us') return time + intervalSec;
  if (intervalSec < 86400) {
    const p = nyParts(time * 1000);
    const s = usSession(p.y, p.m, p.d);
    return s ? Math.min(time + intervalSec, s.close / 1000) : time + intervalSec;
  }
  const days = intervalSec >= 604800 ? 7 : 1;
  for (let k = days - 1; k >= 0; k--) {
    const d = new Date((time + k * 86400) * 1000);
    const s = usSession(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    if (s) return s.close / 1000;
  }
  return time + intervalSec; // semana entera de festivos: improbable
}

/**
 * ¿La vela que empieza en `time` ya terminó a la hora `nowSec`? `marginSec` da tiempo a que lleguen
 * los últimos datos de esa vela (bolsa por sondeo, reloj del móvil algo adelantado): sin margen, una
 * vela "cerrada" aún podría cambiar en el siguiente sondeo y la lectura cambiaría con ella.
 */
export function isCandleClosed(kind: MarketKind, intervalSec: number, time: number, nowSec: number, marginSec = 0): boolean {
  return candleEndsAt(kind, intervalSec, time) + marginSec <= nowSec;
}

/** Las velas ya cerradas (quita la última si sigue en curso). Las anteriores a la última siempre lo están. */
export function closedCandles<T extends { time: number }>(
  candles: readonly T[],
  kind: MarketKind,
  intervalSec: number,
  nowSec: number,
  marginSec = 0,
): readonly T[] {
  const last = candles[candles.length - 1];
  if (!last) return candles;
  return isCandleClosed(kind, intervalSec, last.time, nowSec, marginSec) ? candles : candles.slice(0, -1);
}
