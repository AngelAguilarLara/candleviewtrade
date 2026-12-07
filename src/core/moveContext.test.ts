import { describe, expect, it } from 'vitest';
import { MOVE_MAX_SAMPLE, moveContext } from './moveContext';
import type { Candle } from './types';

/** Velas con los cierres dados (el resto de campos no importa aquí). */
function candles(closes: number[]): Candle[] {
  return closes.map((close, i) => ({ time: i * 60, open: close, high: close, low: close, close, volume: 1 }));
}

/** Serie que alterna subidas y bajadas de `step` (en tanto por uno) y acaba con un cambio `last`. */
function series(count: number, step: number, last: number): Candle[] {
  const closes = [100];
  for (let i = 1; i < count; i++) closes.push(closes[i - 1] * (1 + (i % 2 ? step : -step)));
  closes.push(closes[closes.length - 1] * (1 + last));
  return candles(closes);
}

describe('moveContext (¿es normal este movimiento?)', () => {
  it('sin bastante historia no opina', () => {
    expect(moveContext(series(20, 0.01, 0.05))).toBeNull();
    expect(moveContext([])).toBeNull();
  });

  it('un movimiento mucho mayor que lo habitual es "muy poco habitual"', () => {
    const m = moveContext(series(100, 0.01, 0.05))!;
    expect(m.change).toBeCloseTo(0.05, 6);
    expect(m.typical).toBeCloseTo(0.01, 6);
    expect(m.rank).toBe(1);
    expect(m.size).toBe('huge');
  });

  it('una bajada se compara por tamaño, igual que una subida', () => {
    const m = moveContext(series(100, 0.01, -0.05))!;
    expect(m.change).toBeLessThan(0);
    expect(m.size).toBe('huge');
  });

  it('un movimiento más pequeño que todos es "tranquilo"', () => {
    const m = moveContext(series(100, 0.01, 0.001))!;
    expect(m.rank).toBe(0);
    expect(m.size).toBe('calm');
  });

  it('rangos intermedios: normal y grande', () => {
    // Cambios anteriores de 1 %, 2 %, … 100 % repartidos: la posición sale del orden.
    const closes = [100];
    for (let i = 1; i <= 100; i++) closes.push(closes[i - 1] * (1 + (i % 2 ? 1 : -1) * (i / 1000)));
    const at = (last: number) => moveContext(candles([...closes, closes[closes.length - 1] * (1 + last)]))!;
    expect(at(0.06).size).toBe('normal');
    expect(at(0.09).size).toBe('big');
    expect(at(0.0995).size).toBe('huge');
  });

  it('compara como mucho las últimas velas, no toda la historia', () => {
    const m = moveContext(series(MOVE_MAX_SAMPLE + 300, 0.01, 0.02))!;
    expect(m.sample).toBe(MOVE_MAX_SAMPLE);
  });

  it('ignora cierres a cero (datos rotos) sin dividir entre cero', () => {
    const c = series(100, 0.01, 0.02);
    c[10] = { ...c[10], close: 0 };
    const m = moveContext(c)!;
    expect(Number.isFinite(m.typical)).toBe(true);
  });
});
