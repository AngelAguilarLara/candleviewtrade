import { describe, expect, it, vi } from 'vitest';
import type { Candle } from '../../core/types';
import { PAGE, catchUp, validCandles } from './catchUp';

const c = (t: number, close = 1): Candle => ({ time: t, open: 1, high: 2, low: 0.5, close, volume: 1 });

/** Servidor falso con velas de 60 s desde 0 hasta `until` (incluido). */
function server(until: number) {
  return vi.fn(async (startMs: number) => {
    const out: Candle[] = [];
    for (let t = startMs / 1000; t <= until && out.length < PAGE; t += 60) out.push(c(t, 2));
    return out;
  });
}

describe('catchUp', () => {
  it('hueco pequeño: una página, incluye la vela de partida actualizada', async () => {
    const f = server(60 * 10);
    const r = await catchUp(f, 60 * 7);
    expect(r).toEqual({ kind: 'append', candles: [c(420, 2), c(480, 2), c(540, 2), c(600, 2)] });
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith(420_000);
  });

  it('hueco de varias páginas: sin duplicados en las costuras', async () => {
    const f = server(60 * 2500);
    const r = await catchUp(f, 0);
    expect(r.kind).toBe('append');
    const times = (r as { candles: Candle[] }).candles.map((x) => x.time);
    expect(times).toHaveLength(2501);
    expect(new Set(times).size).toBe(2501);
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('más de MAX_PAGES → recarga completa', async () => {
    const f = server(60 * 6000);
    expect(await catchUp(f, 0, 5)).toEqual({ kind: 'reload' });
  });

  it('sin solapamiento (la vela guardada no existe en el servidor) → recarga', async () => {
    const f = vi.fn(async () => [c(600), c(660)]);
    expect(await catchUp(f, 590)).toEqual({ kind: 'reload' });
  });

  it('respuesta vacía → nada que añadir', async () => {
    expect(await catchUp(async () => [], 600)).toEqual({ kind: 'append', candles: [] });
  });
});

describe('validCandles', () => {
  it('acepta series ordenadas y rechaza el resto', () => {
    expect(validCandles([c(0), c(60)])).toBe(true);
    expect(validCandles([])).toBe(false);
    expect(validCandles([c(60), c(0)])).toBe(false);
    expect(validCandles([c(0), c(0)])).toBe(false);
    expect(validCandles([{ ...c(0), close: NaN }])).toBe(false);
    expect(validCandles('x')).toBe(false);
  });
});
