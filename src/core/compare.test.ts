import { describe, expect, it } from 'vitest';
import { alignStarts, COMPARE_PERIODS, normalize, totalChange } from './compare';
import type { Candle } from './types';

const c = (time: number, close: number): Candle => ({ time, open: close, high: close, low: close, close, volume: 1 });

describe('comparar mercados', () => {
  it('todas empiezan en 0 % y siguen su cambio', () => {
    const p = normalize([c(0, 100), c(60, 110), c(120, 90)]);
    expect(p.map((x) => x.pct)).toEqual([0, expect.closeTo(0.1, 9), expect.closeTo(-0.1, 9)]);
    expect(totalChange(p)).toBeCloseTo(-0.1, 9);
  });

  it('precios muy distintos se comparan igual', () => {
    expect(totalChange(normalize([c(0, 50_000), c(60, 55_000)]))).toBeCloseTo(0.1, 9);
    expect(totalChange(normalize([c(0, 0.05), c(60, 0.055)]))).toBeCloseTo(0.1, 9);
  });

  it('sin datos o con precios rotos no inventa nada', () => {
    expect(normalize([])).toEqual([]);
    expect(normalize([c(0, 0), c(60, 0)])).toEqual([]);
    expect(normalize([c(0, 0), c(60, 100), c(120, 120)]).map((x) => x.time)).toEqual([60, 120]);
    expect(totalChange([])).toBeNull();
  });

  it('recorta al tramo común (una moneda nueva no se compara con 30 días de otra)', () => {
    const [a, b] = alignStarts([
      [c(0, 1), c(60, 2), c(120, 3)],
      [c(60, 10), c(120, 11)],
    ]);
    expect(a.map((x) => x.time)).toEqual([60, 120]);
    expect(b.map((x) => x.time)).toEqual([60, 120]);
  });

  it('periodos con velas y límite razonables (Binance da hasta 1000)', () => {
    for (const p of COMPARE_PERIODS) expect(p.limit).toBeLessThanOrEqual(1000);
  });
});
