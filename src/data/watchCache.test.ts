import { describe, expect, it } from 'vitest';
import { buildWatchCache, usableEntries, WATCH_CACHE_FORMAT, WATCH_MAX_AGE_MS, type WatchCacheEntry } from './watchCache';

const t = (last: number) => ({ last, open: 1, high: 2, low: 0.5, quoteVolume: 10 });
const NOW = 1_800_000_000_000;

describe('usableEntries', () => {
  it('descarta formato distinto, tickers inválidos y datos caducados', () => {
    const value = {
      v: WATCH_CACHE_FORMAT,
      hostId: 'binance',
      entries: {
        BTCUSDT: { ticker: t(100), spark: [1, 2, 3], at: NOW - 1000 },
        OLD: { ticker: t(1), spark: null, at: NOW - WATCH_MAX_AGE_MS - 1 },
        BAD: { ticker: { last: 'x' }, spark: null, at: NOW },
        FUTURE: { ticker: t(1), spark: null, at: NOW + 3_600_000 },
        BADSPARK: { ticker: t(5), spark: ['a'], at: NOW },
      },
    };
    const out = usableEntries(value, NOW);
    expect([...out.keys()].sort()).toEqual(['BADSPARK', 'BTCUSDT']);
    expect(out.get('BADSPARK')!.spark).toBeNull();
    expect(usableEntries({ ...value, v: 99 }, NOW).size).toBe(0);
    expect(usableEntries(null, NOW).size).toBe(0);
    // Otro exchange: nada; host desconocido: se acepta.
    expect(usableEntries(value, NOW, 'binance-us').size).toBe(0);
    expect(usableEntries(value, NOW, null).size).toBe(2);
  });
});

describe('buildWatchCache', () => {
  it('vivo con su hora; lo guardado conserva su hora; purga lo que no es favorito', () => {
    const prev = new Map<string, WatchCacheEntry>([
      ['ETHUSDT', { ticker: t(2), spark: null, at: NOW - 86400_000 }],
      ['GONE', { ticker: t(3), spark: null, at: NOW }],
    ]);
    const live = (s: string) => (s === 'BTCUSDT' ? { ticker: t(100), spark: [1], at: NOW } : null);
    const out = buildWatchCache(['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], live, prev, 'binance');
    expect(Object.keys(out.entries).sort()).toEqual(['BTCUSDT', 'ETHUSDT']);
    expect(out.entries.ETHUSDT.at).toBe(NOW - 86400_000); // no se rejuvenece
    expect(out.hostId).toBe('binance');
  });
});
