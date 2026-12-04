import { describe, expect, it } from 'vitest';
import { withExtras } from './markets';

const mini = { last: 10, open: 9, high: 11, low: 8, quoteVolume: 5000 };

describe('withExtras (volumen/operaciones del gráfico en la fila de favoritos)', () => {
  it('añade lo que falta si es reciente', () => {
    const t = withExtras(mini, { volume: 500, count: 42, vwap: 9.8, at: 1000 }, 1000 + 60_000);
    expect(t).toMatchObject({ last: 10, volume: 500, count: 42, vwap: 9.8 });
  });
  it('no usa datos de hace más de 15 min', () => {
    expect(withExtras(mini, { volume: 500, at: 0 }, 16 * 60_000)).toBe(mini);
  });
  it('no pisa lo que ya trae el ticker', () => {
    expect(withExtras({ ...mini, volume: 7 }, { volume: 500, at: 0 }, 1).volume).toBe(7);
  });
  it('sin datos extra, igual', () => {
    expect(withExtras(mini, undefined, 0)).toBe(mini);
  });
});
