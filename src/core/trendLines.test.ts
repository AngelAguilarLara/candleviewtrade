import { describe, expect, it } from 'vitest';
import { distToSegment, logicalOf, orderPoints, priceAt, trendDir, validTrends } from './trendLines';

const H = 3600;
const D = 86400;
const at = (...ts: number[]) => ts.map((time) => ({ time }));

describe('líneas inclinadas', () => {
  it('logicalOf: la vela exacta, dentro de una vela (otra temporalidad) y nunca la siguiente', () => {
    const cs = at(0, H, 2 * H, 3 * H);
    expect(logicalOf(cs, 2 * H, H)).toBe(2);
    expect(logicalOf(cs, 2 * H + 30 * 60, H)).toBeCloseTo(2.5);
    // Un punto de 1 hora visto en velas de 1 día: la fracción del día.
    expect(logicalOf(at(0, D, 2 * D), D + 14 * H, D)).toBeCloseTo(1 + 14 / 24);
    // Después de la última vela: se queda en la última (los puntos se ponen sobre velas reales).
    expect(logicalOf(cs, 10 * H, H)).toBeCloseTo(3.999);
  });

  it('logicalOf: con huecos (fin de semana en divisas) cuenta velas, no horas', () => {
    // Viernes 20:00, 21:00 … y el domingo 22:00 la siguiente: son velas seguidas.
    const fri = 5 * D;
    const cs = at(fri + 20 * H, fri + 21 * H, fri + 2 * D + 22 * H, fri + 2 * D + 23 * H);
    expect(logicalOf(cs, fri + 2 * D + 22 * H, H)).toBe(2);
    expect(logicalOf(cs, fri + 21 * H, H)).toBe(1);
  });

  it('logicalOf: antes de lo cargado, solo se cuenta hacia atrás en mercados sin huecos', () => {
    const cs = at(10 * H, 11 * H);
    expect(logicalOf(cs, 7 * H, H, true)).toBe(-3);
    expect(logicalOf(cs, 7 * H, H, false)).toBeNull();
    expect(logicalOf([], 7 * H, H, true)).toBeNull();
    expect(logicalOf(cs, NaN, H)).toBeNull();
  });

  it('priceAt: recta por dos puntos (y su prolongación)', () => {
    expect(priceAt(0, 100, 10, 200, 5)).toBe(150);
    expect(priceAt(0, 100, 10, 200, 20)).toBe(300);
    expect(priceAt(3, 50, 3, 70, 9)).toBe(70);
  });

  it('orderPoints: en orden de tiempo; la misma vela no vale', () => {
    const p = { t: 2, price: 10 };
    const q = { t: 1, price: 20 };
    expect(orderPoints(p, q)).toEqual([q, p]);
    expect(orderPoints(p, { t: 2, price: 30 })).toBeNull();
  });

  it('trendDir: sube o baja según los precios', () => {
    expect(trendDir({ a: { t: 1, price: 10 }, b: { t: 2, price: 12 } })).toBe('sube');
    expect(trendDir({ a: { t: 1, price: 10 }, b: { t: 2, price: 9 } })).toBe('baja');
  });

  it('distToSegment: al tramo, y a la prolongación hacia la derecha solo con extend', () => {
    expect(distToSegment(5, 5, 0, 0, 10, 0)).toBe(5);
    expect(distToSegment(15, 0, 0, 0, 10, 0)).toBe(5);
    expect(distToSegment(15, 0, 0, 0, 10, 0, true)).toBe(0);
    expect(distToSegment(-5, 0, 0, 0, 10, 0, true)).toBe(5);
    expect(distToSegment(3, 4, 0, 0, 0, 0)).toBe(5);
  });

  it('validTrends: descarta lo roto, ordena los puntos y respeta el tope', () => {
    const ok = { id: 'a', a: { t: 2, price: 10 }, b: { t: 1, price: 5 }, createdAt: 1 };
    const out = validTrends(
      [
        ok,
        { ...ok },
        { id: 'b', a: { t: 1, price: -1 }, b: { t: 2, price: 1 } },
        { id: 'c', a: { t: 1, price: 1 }, b: { t: 1, price: 2 } },
        null,
        { id: 'd', a: { t: 1, price: 1 }, b: { t: 3, price: 2 } },
      ],
      10,
    );
    expect(out.map((l) => l.id)).toEqual(['a', 'd']);
    expect(out[0].a).toEqual({ t: 1, price: 5 });
    expect(validTrends([ok, { ...ok, id: 'z' }], 1)).toHaveLength(1);
    expect(validTrends('x', 10)).toEqual([]);
  });
});
