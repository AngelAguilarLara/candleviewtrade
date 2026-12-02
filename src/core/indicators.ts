import type { Candle } from './types';

/**
 * Indicadores técnicos, puros y sin dependencias. Cada calculador guarda su salida indexada
 * igual que las velas y sabe recalcular **desde un índice** (`from`): en vivo solo cambia la
 * última vela, así que cada tick cuesta O(1) u O(periodo) en lugar de recorrer todo el histórico.
 * Valor `undefined` = aún no hay suficientes velas (se pinta como hueco).
 */

export type Series = (number | undefined)[];

/**
 * Decimales para osciladores en unidades de precio (MACD): con precios normales basta con 2,
 * pero en monedas diminutas (PEPE, 8 decimales) el MACD necesita más que el propio precio.
 */
export function macdPrecision(pricePrecision: number): number {
  return pricePrecision <= 2 ? 2 : pricePrecision + 2;
}

/** Media simple de `p` valores definidos terminando en i (o undefined). */
function windowMean(src: Series, i: number, p: number): number | undefined {
  if (i < p - 1) return undefined;
  let sum = 0;
  for (let k = i - p + 1; k <= i; k++) {
    const v = src[k];
    if (v === undefined) return undefined;
    sum += v;
  }
  return sum / p;
}

/** SMA(p). */
export function fillSma(src: Series, out: Series, p: number, from = 0): void {
  out.length = src.length;
  for (let i = Math.max(0, from); i < src.length; i++) out[i] = windowMean(src, i, p);
}

/** EMA(p) con semilla SMA de los primeros p valores definidos (convención habitual). */
export function fillEma(src: Series, out: Series, p: number, from = 0): void {
  out.length = src.length;
  const a = 2 / (p + 1);
  for (let i = Math.max(0, from); i < src.length; i++) {
    const v = src[i];
    const prev = i > 0 ? out[i - 1] : undefined;
    if (v === undefined) out[i] = undefined;
    else if (prev !== undefined) out[i] = a * v + (1 - a) * prev;
    else out[i] = windowMean(src, i, p); // semilla (undefined hasta tener p valores)
  }
}

export interface BollingerOut {
  mid: Series;
  upper: Series;
  lower: Series;
}

/** Bandas de Bollinger(p, k) con desviación típica poblacional (convención habitual). */
export function fillBollinger(src: Series, out: BollingerOut, p = 20, k = 2, from = 0): void {
  fillSma(src, out.mid, p, from);
  out.upper.length = out.lower.length = src.length;
  for (let i = Math.max(0, from); i < src.length; i++) {
    const m = out.mid[i];
    if (m === undefined) {
      out.upper[i] = out.lower[i] = undefined;
      continue;
    }
    let ss = 0;
    for (let j = i - p + 1; j <= i; j++) ss += (src[j]! - m) ** 2;
    const sd = Math.sqrt(ss / p);
    out.upper[i] = m + k * sd;
    out.lower[i] = m - k * sd;
  }
}

/** RSI de Wilder(p). Guarda medias de ganancias/pérdidas para continuar desde cualquier índice. */
export class RsiCalc {
  readonly out: Series = [];
  private gain: Series = [];
  private loss: Series = [];
  constructor(readonly p = 14) {}

  fill(src: number[], from = 0): void {
    const { p } = this;
    const n = src.length;
    this.out.length = this.gain.length = this.loss.length = n;
    for (let i = Math.max(0, from); i < n; i++) {
      if (i < p) {
        this.gain[i] = this.loss[i] = this.out[i] = undefined;
        continue;
      }
      let g: number;
      let l: number;
      if (i === p) {
        g = 0;
        l = 0;
        for (let k = 1; k <= p; k++) {
          const d = src[k] - src[k - 1];
          if (d > 0) g += d;
          else l -= d;
        }
        g /= p;
        l /= p;
      } else {
        const d = src[i] - src[i - 1];
        g = (this.gain[i - 1]! * (p - 1) + Math.max(d, 0)) / p;
        l = (this.loss[i - 1]! * (p - 1) + Math.max(-d, 0)) / p;
      }
      this.gain[i] = g;
      this.loss[i] = l;
      this.out[i] = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
    }
  }
}

/** MACD(rápida, lenta, señal): línea, señal e histograma. */
export class MacdCalc {
  readonly macd: Series = [];
  readonly signal: Series = [];
  readonly hist: Series = [];
  private fast: Series = [];
  private slow: Series = [];
  constructor(
    readonly fastP = 12,
    readonly slowP = 26,
    readonly signalP = 9,
  ) {}

  fill(src: number[], from = 0): void {
    fillEma(src, this.fast, this.fastP, from);
    fillEma(src, this.slow, this.slowP, from);
    const n = src.length;
    this.macd.length = n;
    for (let i = Math.max(0, from); i < n; i++) {
      const f = this.fast[i];
      const s = this.slow[i];
      this.macd[i] = f !== undefined && s !== undefined ? f - s : undefined;
    }
    fillEma(this.macd, this.signal, this.signalP, from);
    this.hist.length = n;
    for (let i = Math.max(0, from); i < n; i++) {
      const m = this.macd[i];
      const s = this.signal[i];
      this.hist[i] = m !== undefined && s !== undefined ? m - s : undefined;
    }
  }
}

/** Velas Heikin-Ashi (recalculables desde `from`, que depende de la vela anterior). */
export function fillHeikinAshi(src: readonly Candle[], out: Candle[], from = 0): void {
  out.length = src.length;
  for (let i = Math.max(0, from); i < src.length; i++) {
    const c = src[i];
    const close = (c.open + c.high + c.low + c.close) / 4;
    const prev = i > 0 ? out[i - 1] : undefined;
    const open = prev ? (prev.open + prev.close) / 2 : (c.open + c.close) / 2;
    out[i] = {
      time: c.time,
      open,
      high: Math.max(c.high, open, close),
      low: Math.min(c.low, open, close),
      close,
      volume: c.volume,
    };
  }
}

/**
 * ATR de Wilder(p): rango verdadero medio, en unidades de precio. Sirve para medir "cuánto se mueve
 * normalmente" y expresar umbrales que valgan igual en 1 m que en 1 semana.
 */
export function fillAtr(src: readonly Candle[], out: Series, p = 14, from = 0): void {
  const n = src.length;
  out.length = n;
  const tr = (i: number) => {
    const c = src[i];
    if (i === 0) return c.high - c.low;
    const pc = src[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
  };
  for (let i = Math.max(0, from); i < n; i++) {
    if (i < p) out[i] = undefined;
    else if (i === p) {
      let sum = 0;
      for (let k = 1; k <= p; k++) sum += tr(k);
      out[i] = sum / p;
    } else out[i] = (out[i - 1]! * (p - 1) + tr(i)) / p;
  }
}
