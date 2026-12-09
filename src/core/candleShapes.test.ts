import { describe, expect, it } from 'vitest';
import { bodySize, classify, findShapes, FIRST_INDEX, S } from './candleShapes';
import type { Candle } from './types';

let t = 0;
const k = (open: number, high: number, low: number, close: number): Candle => ({
  time: (t += 60),
  open,
  high,
  low,
  close,
  volume: 1,
});

/** Velas normales alrededor de `p`: recorrido 10, cuerpo 4, alternando color. */
function base(n: number, p = 100): Candle[] {
  return Array.from({ length: n }, (_, i) => (i % 2 ? k(p - 2, p + 5, p - 5, p + 2) : k(p + 2, p + 5, p - 5, p - 2)));
}
/** `n` velas que bajan (o suben) 6 cada una desde `p`, recorrido 10. */
function walk(n: number, p: number, dir: 1 | -1): Candle[] {
  return Array.from({ length: n }, (_, i) => {
    const o = p + dir * 6 * i;
    const c = o + dir * 6;
    return k(o, Math.max(o, c) + 2, Math.min(o, c) - 2, c);
  });
}
const last = (cs: Candle[]) => classify(cs, cs.length - 1);

describe('formas de vela', () => {
  it('martillo solo tras una caída; la misma forma tras una subida es hombre colgado; en lateral, nada', () => {
    const down = [...base(16), ...walk(6, 100, -1)];
    const p = down[down.length - 1].close;
    const hammer = k(p - 1, p + 1.5, p - 13, p + 1);
    expect(last([...down, hammer])?.shape).toBe('martillo');

    const up = [...base(16), ...walk(6, 100, 1)];
    const q = up[up.length - 1].close;
    expect(last([...up, k(q - 1, q + 1.5, q - 13, q + 1)])?.shape).toBe('colgado');

    const flat = base(22);
    expect(last([...flat, k(99, 101.5, 87, 101)])).toBeNull();
  });

  it('estrella fugaz tras una subida; martillo invertido tras una caída', () => {
    const up = [...base(16), ...walk(6, 100, 1)];
    const q = up[up.length - 1].close;
    expect(last([...up, k(q + 1, q + 13, q - 1.5, q - 1)])?.shape).toBe('estrella');
    const down = [...base(16), ...walk(6, 100, -1)];
    const p = down[down.length - 1].close;
    expect(last([...down, k(p + 1, p + 13, p - 1.5, p - 1)])?.shape).toBe('invertido');
  });

  it('doji va antes que martillo (una libélula no es un martillo) y antes que peonza', () => {
    const down = [...base(16), ...walk(6, 100, -1)];
    const p = down[down.length - 1].close;
    expect(last([...down, k(p, p + 0.5, p - 12, p + 0.3)])?.shape).toBe('doji');
    expect(last([...base(22), k(100, 106, 94, 100.4)])?.shape).toBe('doji');
  });

  it('peonza: cuerpo pequeño con mechas a los dos lados', () => {
    expect(last([...base(22), k(99, 105, 93, 101)])?.shape).toBe('peonza');
  });

  it('vela grande: cuerpo ≥ 1,5 × la media y casi sin mechas', () => {
    const h = last([...base(22), k(96, 109, 95, 108)]);
    expect(h?.shape).toBe('grande');
    expect(h!.bodyX).toBeCloseTo(3, 5);
  });

  it('envolvente de subida tras una caída; de bajada tras una subida', () => {
    const down = [...base(16), ...walk(6, 100, -1)];
    const p = down[down.length - 1].close;
    const cs = [...down, k(p, p + 1, p - 5, p - 4), k(p - 5, p + 3, p - 6, p + 2)];
    expect(last(cs)?.shape).toBe('envolvente-sube');

    const up = [...base(16), ...walk(6, 100, 1)];
    const q = up[up.length - 1].close;
    expect(last([...up, k(q, q + 5, q - 1, q + 4), k(q + 5, q + 6, q - 3, q - 2)])?.shape).toBe('envolvente-baja');
  });

  it('envolvente: no cuenta si la primera es una raya (cripto: apertura ≈ cierre anterior)', () => {
    const down = [...base(16), ...walk(6, 100, -1)];
    const p = down[down.length - 1].close;
    const cs = [...down, k(p, p + 1, p - 1, p - 0.2), k(p - 0.2, p + 3, p - 1, p + 2.5)];
    expect(last(cs)?.shape).not.toBe('envolvente-sube');
  });

  it('no se leen: velas planas, rango medio 0, pocos escalones de precio, velas recortadas', () => {
    const flat = Array.from({ length: 22 }, () => k(1, 1, 1, 1));
    expect(last([...flat, k(1, 1, 1, 1)])).toBeNull();
    expect(last([...flat, k(1, 1.2, 0.9, 1)])).toBeNull();
    const cs = [...base(22), k(100, 106, 94, 100.4)];
    expect(classify(cs, cs.length - 1, { minMove: 5 })).toBeNull();
    expect(classify(cs, cs.length - 1, { intervalSec: 3600, durationOf: () => 1800 })).toBeNull();
    expect(classify(cs, cs.length - 1, { intervalSec: 3600, durationOf: () => 3600 })?.shape).toBe('doji');
  });

  it('bolsa: una vela recortada (fin de sesión) no se lee ni como tamaño ni como primera de una envolvente', () => {
    const cs = [...base(22), k(99, 105, 95, 100)];
    const short = cs[cs.length - 1].time;
    const o = { intervalSec: 3600, durationOf: (time: number) => (time === short ? 1800 : 3600) };
    expect(bodySize(cs, cs.length - 1, o)).toBeNull();
    expect(bodySize(cs, cs.length - 1)?.size).toBe('pequeño');

    const down = [...base(16), ...walk(6, 100, -1)];
    const p = down[down.length - 1].close;
    const pair = [...down, k(p, p + 1, p - 5, p - 4), k(p - 5, p + 3, p - 6, p + 2)];
    const first = pair[pair.length - 2].time;
    const cut = { intervalSec: 3600, durationOf: (time: number) => (time === first ? 1800 : 3600) };
    expect(classify(pair, pair.length - 1, cut)?.shape).not.toBe('envolvente-sube');
  });

  it('sin historia suficiente no clasifica', () => {
    const cs = [...base(FIRST_INDEX - 1), k(100, 106, 94, 100.4)];
    expect(classify(cs, cs.length - 1)).toBeNull();
  });

  it('findShapes: solo las últimas velas, en orden', () => {
    const cs = [...base(22), k(100, 106, 94, 100.4), ...base(3), k(96, 109, 95, 108)];
    const hits = findShapes(cs);
    expect(hits.map((h) => h.shape)).toEqual(['doji', 'grande']);
    expect(hits[1].index).toBe(cs.length - 1);
    const long = [...base(22), k(100, 106, 94, 100.4), ...base(S.recent)];
    expect(findShapes(long)).toEqual([]);
  });

  it('bodySize: mismos cortes que vela grande', () => {
    expect(bodySize([...base(22), k(96, 109, 95, 108)], 22)?.size).toBe('grande');
    expect(bodySize([...base(22), k(99, 105, 95, 100)], 22)?.size).toBe('pequeño');
    expect(bodySize([...base(22), k(98, 105, 95, 102)], 22)?.size).toBe('normal');
  });
});
