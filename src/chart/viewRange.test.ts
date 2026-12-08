import { describe, expect, it } from 'vitest';
import { viewRange } from './viewRange';

const H4 = 4 * 3600;
const DAY = 86400;
/** `n` velas de 4 h que acaban en `end`. */
const series = (n: number, end = 2_000_000_000) => Array.from({ length: n }, (_, i) => end - (n - 1 - i) * H4);

describe('viewRange ("Último mes" y "Todo")', () => {
  it('último mes: desde la primera vela de los últimos 30 días', () => {
    const t = series(1000);
    const r = viewRange('month', t, true);
    expect(r.done).toBe(true);
    expect(t[t.length - 1] - t[r.from]).toBe(30 * DAY);
    expect(t[r.from - 1]).toBeLessThan(t[t.length - 1] - 30 * DAY);
  });

  it('último mes sin velas suficientes: pide más; si no hay más, enseña lo que hay', () => {
    const t = series(100); // ~16 días
    expect(viewRange('month', t, true)).toEqual({ from: -1, done: false });
    expect(viewRange('month', t, false)).toEqual({ from: 0, done: true });
  });

  it('todo: desde la primera vela; termina cuando no se puede cargar más', () => {
    expect(viewRange('all', series(10), true)).toEqual({ from: -1, done: false });
    expect(viewRange('all', series(10), false)).toEqual({ from: -1, done: true });
  });
});
