import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Candle } from '../../core/types';
import {
  MAX_CANDLES,
  MAX_SERIES,
  clearCache,
  readMeta,
  readSeries,
  resetCacheForTests,
  seriesKey,
  writeMeta,
  writeSeries,
} from './db';

const candles = (n: number): Candle[] =>
  Array.from({ length: n }, (_, i) => ({ time: i * 60, open: 1, high: 2, low: 0.5, close: 1.5, volume: i }));

beforeEach(async () => {
  await resetCacheForTests();
  // Base de datos limpia en cada test.
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('caché de series', () => {
  it('ida y vuelta, recortando a las últimas MAX_CANDLES', async () => {
    const key = seriesKey('BINANCE', 'BTCUSDT', '1h');
    expect(key).toBe('BINANCE:BTCUSDT:1h');
    expect(await readSeries(key)).toBeNull();
    expect(await writeSeries(key, candles(MAX_CANDLES + 10))).toBe(true);
    const r = await readSeries(key);
    expect(r!.candles).toHaveLength(MAX_CANDLES);
    expect(r!.candles[0].time).toBe(10 * 60);
    expect(r!.savedAt).toBeGreaterThan(0);
  });

  it('LRU: al pasar de MAX_SERIES se borra la menos usada', async () => {
    let t = 1_000;
    vi.spyOn(Date, 'now').mockImplementation(() => (t += 10));
    for (let i = 0; i < MAX_SERIES; i++) await writeSeries(`K${i}`, candles(2));
    await writeSeries('K0', candles(2)); // K0 pasa a ser reciente (se vuelve a guardar)
    await writeSeries('NUEVA', candles(2));
    expect(await readSeries('K0')).not.toBeNull();
    expect(await readSeries('K1')).toBeNull(); // la más antigua sin usar
    expect(await readSeries('NUEVA')).not.toBeNull();
  });

  it('lista vacía no se guarda', async () => {
    expect(await writeSeries('X', [])).toBe(false);
  });
});

describe('meta', () => {
  it('guarda valor y respeta la antigüedad máxima', async () => {
    await writeMeta('catalog', [1, 2, 3]);
    expect((await readMeta<number[]>('catalog'))!.value).toEqual([1, 2, 3]);
    expect(await readMeta('catalog', -1)).toBeNull();
  });

  it('clearCache vacía series y meta', async () => {
    await writeMeta('a', 1);
    await writeSeries('S', candles(3));
    expect(await clearCache()).toBe(true);
    expect(await readMeta('a')).toBeNull();
    expect(await readSeries('S')).toBeNull();
  });
});

describe('sin IndexedDB', () => {
  it('todo devuelve null/false sin lanzar', async () => {
    await resetCacheForTests();
    vi.stubGlobal('indexedDB', undefined);
    expect(await readSeries('X')).toBeNull();
    expect(await writeSeries('X', candles(1))).toBe(false);
    expect(await readMeta('m')).toBeNull();
    expect(await writeMeta('m', 1)).toBe(false);
    expect(await clearCache()).toBe(false);
  });
});
