import type { Candle } from '../core/types';
import { MacdCalc, RsiCalc, fillBollinger, fillEma, fillHeikinAshi, fillSma, type BollingerOut, type Series } from '../core/indicators';
import type { IndicatorId } from '../state/settingsStore';

/** Periodos fijos v1 (coinciden con las etiquetas de settingsStore.INDICATORS). */
export const PERIODS = { ema: 20, sma: 50, bb: 20, bbK: 2, rsi: 14 } as const;

export type Enabled = Readonly<Record<IndicatorId, boolean>>;

/** Valores de una vela para la leyenda (undefined = sin datos suficientes). */
export interface LegendValues {
  candle: Candle;
  ema?: number;
  sma?: number;
  bb?: { upper?: number; mid?: number; lower?: number };
  rsi?: number;
  macd?: { macd?: number; signal?: number; hist?: number };
}

/**
 * Cálculo de indicadores sobre las velas REALES (sin lwc). Recalcula desde un índice para que
 * los ticks en vivo cuesten poco. Solo calcula lo activado; al activar uno se calcula entero.
 */
export class IndicatorEngine {
  closes: number[] = [];
  ha: Candle[] = [];
  ema: Series = [];
  sma: Series = [];
  bb: BollingerOut = { mid: [], upper: [], lower: [] };
  readonly rsi = new RsiCalc(PERIODS.rsi);
  readonly macd = new MacdCalc(12, 26, 9);

  /** Vacía todo (nuevo símbolo/temporalidad): ningún `from` posterior debe leer datos viejos. */
  clear() {
    this.closes = [];
    this.ha = [];
    this.ema = [];
    this.sma = [];
    this.bb = { mid: [], upper: [], lower: [] };
    this.rsi.fill([], 0);
    this.macd.fill([], 0);
  }

  /** Recalcula desde `from` (0 = todo) lo necesario para el tipo de gráfico y los indicadores activos. */
  compute(data: readonly Candle[], from: number, enabled: Enabled, needHa: boolean) {
    const n = data.length;
    from = Math.max(0, Math.min(from, n));
    this.closes.length = n;
    for (let i = from; i < n; i++) this.closes[i] = data[i].close;
    // Un cálculo apagado se vacía; al volver a activarlo, longitud < from → se recalcula entero.
    const start = (len: number) => (len >= from ? from : 0);
    if (needHa) fillHeikinAshi(data, this.ha, start(this.ha.length));
    else this.ha.length = 0;
    if (enabled.ema) fillEma(this.closes, this.ema, PERIODS.ema, start(this.ema.length));
    else this.ema.length = 0;
    if (enabled.sma) fillSma(this.closes, this.sma, PERIODS.sma, start(this.sma.length));
    else this.sma.length = 0;
    if (enabled.bb) fillBollinger(this.closes, this.bb, PERIODS.bb, PERIODS.bbK, start(this.bb.mid.length));
    else this.bb.mid.length = this.bb.upper.length = this.bb.lower.length = 0;
    if (enabled.rsi) this.rsi.fill(this.closes, start(this.rsi.out.length));
    else this.rsi.fill([], 0);
    if (enabled.macd) this.macd.fill(this.closes, start(this.macd.macd.length));
    else this.macd.fill([], 0);
  }

  valuesAt(data: readonly Candle[], i: number, enabled: Enabled): LegendValues | null {
    const candle = data[i];
    if (!candle) return null;
    const v: LegendValues = { candle };
    if (enabled.ema) v.ema = this.ema[i];
    if (enabled.sma) v.sma = this.sma[i];
    if (enabled.bb) v.bb = { upper: this.bb.upper[i], mid: this.bb.mid[i], lower: this.bb.lower[i] };
    if (enabled.rsi) v.rsi = this.rsi.out[i];
    if (enabled.macd) v.macd = { macd: this.macd.macd[i], signal: this.macd.signal[i], hist: this.macd.hist[i] };
    return v;
  }
}

/**
 * Fusiona velas en vivo (tiempo UTC) en `data`, que está ordenado. Solo se admite actualizar la última
 * o añadir posteriores (lo que acepta lwc). Devuelve el primer índice cambiado, o -1 si nada cambió.
 */
export function mergeCandles(data: Candle[], incoming: readonly Candle[]): number {
  let first = -1;
  const mark = (i: number) => {
    if (first < 0 || i < first) first = i;
  };
  const sorted = [...incoming].sort((a, b) => a.time - b.time);
  for (const c of sorted) {
    const last = data[data.length - 1];
    if (last && c.time < last.time) {
      // Corrección de una vela anterior que ya existe (bolsa: los datos oficiales corrigen la vela
      // recién cerrada cuando el precio al segundo ya abrió la siguiente). Si no existe, se ignora.
      const i = indexOfTime(data, c.time);
      if (i >= 0 && !sameCandle(data[i], c)) {
        data[i] = c;
        mark(i);
      }
      continue;
    }
    if (last && c.time === last.time) {
      data[data.length - 1] = c;
      mark(data.length - 1);
    } else {
      data.push(c);
      mark(data.length - 1);
    }
  }
  return first;
}

function sameCandle(a: Candle, b: Candle): boolean {
  return a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && a.volume === b.volume && a.provisional === b.provisional;
}

/** Búsqueda binaria por tiempo (data ordenado). -1 si no está. */
function indexOfTime(data: readonly Candle[], time: number): number {
  let lo = 0;
  let hi = data.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const t = data[mid].time;
    if (t === time) return mid;
    if (t < time) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

/** Paneles inferiores en orden fijo (RSI y luego MACD): índice de panel de cada uno. */
export function layoutPanes(enabled: Enabled): { rsi?: number; macd?: number; count: number } {
  const out: { rsi?: number; macd?: number; count: number } = { count: 0 };
  if (enabled.rsi) out.rsi = ++out.count;
  if (enabled.macd) out.macd = ++out.count;
  return out;
}
