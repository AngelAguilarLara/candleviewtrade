import { describe, expect, it } from 'vitest';
import type { Candle } from '../core/types';
import { IndicatorEngine, layoutPanes, mergeCandles, type Enabled } from './indicatorEngine';

const ALL: Enabled = { volume: true, sma: true, ema: true, bb: true, rsi: true, macd: true };
const NONE: Enabled = { volume: false, sma: false, ema: false, bb: false, rsi: false, macd: false };

const candle = (i: number, close = 100 + Math.sin(i / 5) * 10 + (i % 3)): Candle => ({
  time: i * 60,
  open: close - 1,
  high: close + 2,
  low: close - 2,
  close,
  volume: 1,
});

describe('mergeCandles', () => {
  it('actualiza la última, añade nuevas y devuelve el primer índice cambiado', () => {
    const d = [candle(0), candle(1)];
    expect(mergeCandles(d, [candle(3), { ...candle(1), close: 7 }, candle(2)])).toBe(1);
    expect(d.map((c) => c.time)).toEqual([0, 60, 120, 180]);
    expect(d[1].close).toBe(7);
  });

  it('una vela anterior idéntica o inexistente no cambia nada', () => {
    const d = [candle(0), candle(2)];
    expect(mergeCandles(d, [candle(0)])).toBe(-1);
    expect(mergeCandles(d, [candle(1)])).toBe(-1); // no existe: no se inserta en medio
    expect(d).toHaveLength(2);
  });

  it('corrige una vela anterior existente (datos oficiales tras el precio al segundo)', () => {
    const d = [candle(0), candle(1), candle(2)];
    expect(mergeCandles(d, [{ ...candle(1), close: 99, volume: 5 }, { ...candle(2), close: 7 }])).toBe(1);
    expect(d[1]).toMatchObject({ close: 99, volume: 5 });
    expect(d[2].close).toBe(7);
  });

  it('varias velas nuevas de golpe (pestaña oculta) → desde la primera nueva', () => {
    const d = [candle(0)];
    expect(mergeCandles(d, [candle(1), candle(2), candle(3)])).toBe(1);
    expect(d).toHaveLength(4);
  });
});

describe('IndicatorEngine', () => {
  it('incremental desde el primer índice cambiado = completo', () => {
    const base = Array.from({ length: 200 }, (_, i) => candle(i));
    const inc = new IndicatorEngine();
    const live = base.slice(0, 150);
    inc.compute(live, 0, ALL, true);
    const from = mergeCandles(live, base.slice(149, 200));
    inc.compute(live, from, ALL, true);

    const full = new IndicatorEngine();
    full.compute(base, 0, ALL, true);
    const r = (v?: number) => (v === undefined ? v : +v.toFixed(9));
    for (let i = 0; i < 200; i++) {
      const a = inc.valuesAt(live, i, ALL)!;
      const b = full.valuesAt(base, i, ALL)!;
      expect(r(a.ema)).toBe(r(b.ema));
      expect(r(a.bb?.upper)).toBe(r(b.bb?.upper));
      expect(r(a.rsi)).toBe(r(b.rsi));
      expect(r(a.macd?.signal)).toBe(r(b.macd?.signal));
      expect(r(inc.ha[i].open)).toBe(r(full.ha[i].open));
    }
  });

  it('activar un indicador más tarde lo calcula entero', () => {
    const d = Array.from({ length: 80 }, (_, i) => candle(i));
    const e = new IndicatorEngine();
    e.compute(d, 0, NONE, false);
    e.compute(d, 79, { ...NONE, ema: true }, false); // solo cambió la última, pero la EMA está vacía
    expect(e.ema[19]).toBeDefined();
    expect(e.ema[79]).toBeDefined();
    // Apagar, añadir velas y volver a encender: nada viejo se cuela.
    e.compute(d, 0, { ...NONE, sma: true, bb: true }, false);
    e.compute(d, 0, NONE, false);
    d.push(candle(80), candle(81));
    e.compute(d, 80, NONE, false);
    e.compute(d, 81, { ...NONE, sma: true, bb: true }, false);
    expect(e.sma[60]).toBeDefined();
    expect(e.bb.upper[60]).toBeDefined();
    expect(e.sma).toHaveLength(82);
  });

  it('valuesAt usa la vela real (no Heikin-Ashi) y da undefined al principio', () => {
    const d = Array.from({ length: 30 }, (_, i) => candle(i));
    const e = new IndicatorEngine();
    e.compute(d, 0, ALL, true);
    const v = e.valuesAt(d, 5, ALL)!;
    expect(v.candle).toBe(d[5]);
    expect(v.ema).toBeUndefined();
    expect(v.sma).toBeUndefined();
    expect(e.valuesAt(d, 30, ALL)).toBeNull();
  });

  it('clear vacía los cálculos', () => {
    const e = new IndicatorEngine();
    e.compute([candle(0), candle(1)], 0, ALL, true);
    e.clear();
    expect(e.closes).toHaveLength(0);
    expect(e.rsi.out).toHaveLength(0);
  });
});

describe('layoutPanes', () => {
  it('orden fijo RSI → MACD', () => {
    expect(layoutPanes(NONE)).toEqual({ count: 0 });
    expect(layoutPanes({ ...NONE, macd: true })).toEqual({ macd: 1, count: 1 });
    expect(layoutPanes({ ...NONE, rsi: true, macd: true })).toEqual({ rsi: 1, macd: 2, count: 2 });
  });
});

describe('mergeCandles con rellenos provisionales', () => {
  it('la vela oficial idéntica al relleno lo sustituye (quita la marca)', () => {
    const base = { open: 10, high: 10, low: 10, close: 10, volume: 0 };
    const data: Candle[] = [{ time: 1, ...base, provisional: true }, { time: 2, ...base, close: 11, high: 11 }];
    expect(mergeCandles(data, [{ time: 1, ...base }])).toBe(0);
    expect(data[0].provisional).toBeUndefined();
  });
});
