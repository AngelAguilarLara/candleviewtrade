import { describe, expect, it } from 'vitest';
import { mergeTrade, parseMiniTicker, parseRestKline, parseSymbolMeta, parseWsKline } from './mapping';

describe('parseo de Binance', () => {
  it('kline REST → vela en segundos', () => {
    const c = parseRestKline([1733011200000, '96000.10', '96500.00', '95800.50', '96210.00', '123.45', 1733012099999]);
    expect(c).toEqual({ time: 1733011200, open: 96000.1, high: 96500, low: 95800.5, close: 96210, volume: 123.45 });
  });

  it('kline WS → vela', () => {
    const c = parseWsKline({ t: 1733011200000, o: '1', h: '2', l: '0.5', c: '1.5', v: '10', x: false });
    expect(c).toEqual({ time: 1733011200, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 });
  });

  it('miniTicker → ticker 24 h', () => {
    expect(parseMiniTicker({ c: '100', o: '90', h: '110', l: '85', q: '5000' })).toEqual({
      last: 100,
      open: 90,
      high: 110,
      low: 85,
      quoteVolume: 5000,
    });
  });

  it('exchangeInfo → meta con precisión desde tickSize', () => {
    const meta = parseSymbolMeta({
      symbol: 'PEPEUSDT',
      baseAsset: 'PEPE',
      quoteAsset: 'USDT',
      filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.00000001' }],
    });
    expect(meta).toEqual({ symbol: 'PEPEUSDT', base: 'PEPE', quote: 'USDT', precision: 8, minMove: 1e-8 });
  });
});

describe('mergeTrade', () => {
  const candle = { time: 1000, open: 10, high: 12, low: 9, close: 11, volume: 5 };

  it('actualiza máximo, cierre y volumen dentro de la vela', () => {
    expect(mergeTrade(candle, 13, 2, 1030_000, 60)).toEqual({ ...candle, high: 13, close: 13, volume: 7 });
  });

  it('actualiza mínimo', () => {
    expect(mergeTrade(candle, 8, 1, 1059_999, 60)).toEqual({ ...candle, low: 8, close: 8, volume: 6 });
  });

  it('ignora operaciones fuera de la vela (la nueva vela llega por el stream de klines)', () => {
    expect(mergeTrade(candle, 13, 2, 1060_000, 60)).toBeNull();
    expect(mergeTrade(candle, 13, 2, 999_000, 60)).toBeNull();
  });
});
