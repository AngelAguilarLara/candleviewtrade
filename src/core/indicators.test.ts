import { describe, expect, it } from 'vitest';
import { MacdCalc, RsiCalc, fillAtr, fillBollinger, fillEma, fillHeikinAshi, fillSma, type Series } from './indicators';
import type { Candle } from './types';

const close = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
const round = (s: Series, d = 4) => s.map((v) => (v === undefined ? v : +v.toFixed(d)));

describe('SMA / EMA', () => {
  it('SMA con huecos al principio', () => {
    const out: Series = [];
    fillSma([1, 2, 3, 4, 5], out, 3);
    expect(out).toEqual([undefined, undefined, 2, 3, 4]);
  });

  it('EMA con semilla SMA', () => {
    const out: Series = [];
    fillEma([1, 2, 3, 4, 5], out, 3); // a = 0,5
    expect(out).toEqual([undefined, undefined, 2, 3, 4]);
    fillEma([2, 4, 6, 8], out, 2); // a = 2/3; semilla (2+4)/2 = 3
    expect(round(out)).toEqual([undefined, 3, 5, 7]);
  });

  it('EMA de una serie con huecos iniciales (señal del MACD)', () => {
    const out: Series = [];
    fillEma([undefined, undefined, 2, 4, 6], out, 2);
    expect(round(out)).toEqual([undefined, undefined, undefined, 3, 5]);
  });
});

describe('Bollinger', () => {
  it('desviación poblacional', () => {
    const b = { mid: [] as Series, upper: [] as Series, lower: [] as Series };
    fillBollinger([2, 4, 4, 4, 5, 5, 7, 9], b, 8, 2);
    // media 5, σ poblacional 2
    expect(b.mid[7]).toBe(5);
    expect(b.upper[7]).toBe(9);
    expect(b.lower[7]).toBe(1);
    expect(b.mid[6]).toBeUndefined();
  });
});

describe('RSI (Wilder)', () => {
  it('solo subidas → 100, solo bajadas → 0, plano → 50', () => {
    const r = new RsiCalc(3);
    r.fill([1, 2, 3, 4, 5]);
    expect(r.out.slice(0, 3)).toEqual([undefined, undefined, undefined]);
    expect(r.out[3]).toBe(100);
    r.fill([5, 4, 3, 2, 1]);
    expect(r.out[4]).toBe(0);
    r.fill([1, 1, 1, 1]);
    expect(r.out[3]).toBe(50);
  });

  it('valor de referencia con suavizado de Wilder', () => {
    const r = new RsiCalc(2);
    r.fill([10, 12, 11, 13]);
    // i=2: gan (2+0)/2=1, pérd (0+1)/2=0,5 → RSI 66,67
    expect(+r.out[2]!.toFixed(2)).toBe(66.67);
    // i=3: gan (1·1+2)/2=1,5, pérd (0,5·1+0)/2=0,25 → RS 6 → 85,71
    expect(+r.out[3]!.toFixed(2)).toBe(85.71);
  });
});

describe('MACD', () => {
  it('serie lineal: MACD constante tras estabilizarse y señal → mismo valor', () => {
    const m = new MacdCalc(3, 6, 3);
    const src = close(60, (i) => 100 + i);
    m.fill(src);
    expect(m.macd[4]).toBeUndefined();
    expect(m.macd[5]).toBeDefined();
    expect(m.signal[6]).toBeUndefined();
    expect(m.signal[7]).toBeDefined();
    // Con pendiente 1, EMA(p) va (p-1)/2 por detrás: 2,5 − 1 = 1,5
    expect(+m.macd[59]!.toFixed(6)).toBe(1.5);
    expect(+m.hist[59]!.toFixed(6)).toBe(0);
  });
});

describe('recálculo incremental = recálculo completo', () => {
  const src = close(300, (i) => 100 + 10 * Math.sin(i / 7) + (i % 5));

  it('al cambiar la última vela y al añadir una', () => {
    const full = new MacdCalc();
    const inc = new MacdCalc();
    const rsiFull = new RsiCalc();
    const rsiInc = new RsiCalc();
    const a = src.slice(0, 299);
    inc.fill(a);
    rsiInc.fill(a);
    // Tick: cambia la última; después llega una nueva.
    a[298] += 3;
    inc.fill(a, 298);
    rsiInc.fill(a, 298);
    a.push(src[299]);
    inc.fill(a, 299);
    rsiInc.fill(a, 299);
    full.fill(a);
    rsiFull.fill(a);
    expect(round(inc.macd, 8)).toEqual(round(full.macd, 8));
    expect(round(inc.signal, 8)).toEqual(round(full.signal, 8));
    expect(round(rsiInc.out, 8)).toEqual(round(rsiFull.out, 8));
  });
});

describe('Heikin-Ashi', () => {
  it('fórmulas y dependencia de la vela anterior', () => {
    const c: Candle[] = [
      { time: 0, open: 10, high: 14, low: 8, close: 12, volume: 1 },
      { time: 60, open: 12, high: 16, low: 11, close: 15, volume: 2 },
    ];
    const out: Candle[] = [];
    fillHeikinAshi(c, out);
    expect(out[0]).toMatchObject({ open: 11, close: 11, high: 14, low: 8 });
    // close = (12+16+11+15)/4 = 13,5; open = (11+11)/2 = 11
    expect(out[1]).toMatchObject({ open: 11, close: 13.5, high: 16, low: 11, volume: 2 });
  });
});

describe('ATR (Wilder)', () => {
  const k = (h: number, l: number, c: number): Candle => ({ time: 0, open: c, high: h, low: l, close: c, volume: 0 });
  it('semilla = media del rango verdadero y suavizado de Wilder después', () => {
    // TR desde la vela 1: max(h-l, |h-cAnt|, |l-cAnt|)
    const src = [k(10, 8, 9), k(11, 9, 10), k(12, 10, 11), k(15, 11, 14)];
    const out: Series = [];
    fillAtr(src, out, 2);
    // TR1 = 2, TR2 = 2 → ATR[2] = 2; TR3 = max(4, 4, 0) = 4 → ATR[3] = (2·1 + 4)/2 = 3
    expect(out).toEqual([undefined, undefined, 2, 3]);
  });
  it('recálculo desde un índice = recálculo completo', () => {
    const src = Array.from({ length: 60 }, (_, i) => k(100 + Math.sin(i) * 5 + 2, 100 + Math.sin(i) * 5 - 2, 100 + Math.sin(i) * 5));
    const full: Series = [];
    fillAtr(src, full, 14);
    const inc: Series = [];
    fillAtr(src.slice(0, 40), inc, 14);
    fillAtr(src, inc, 14, 39);
    expect(round(inc)).toEqual(round(full));
  });
});
