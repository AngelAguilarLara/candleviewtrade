import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute } from './route';

describe('parseRoute', () => {
  it('gráfico con mercado y temporalidad', () => {
    expect(parseRoute('#/grafico/BINANCE:BTCUSDT?tf=1h')).toEqual({
      view: 'chart',
      exchange: 'BINANCE',
      symbol: 'BTCUSDT',
      tf: '1h',
    });
  });

  it('acepta minúsculas, alias en inglés y sin mercado', () => {
    expect(parseRoute('#/chart/ethusdt')).toEqual({ view: 'chart', exchange: 'BINANCE', symbol: 'ETHUSDT' });
    expect(parseRoute('#/grafico/binance%3Asolusdt')).toMatchObject({ symbol: 'SOLUSDT' });
  });

  it('ignora temporalidades desconocidas', () => {
    expect(parseRoute('#/grafico/BTCUSDT?tf=3h')).not.toHaveProperty('tf');
  });

  it('mercados y rutas inválidas', () => {
    expect(parseRoute('#/mercados')).toEqual({ view: 'markets' });
    expect(parseRoute('#/ajustes')).toEqual({ view: 'settings' });
    expect(formatRoute({ view: 'settings' })).toBe('#/ajustes');
    expect(parseRoute('')).toBeNull();
    expect(parseRoute('#/grafico/')).toBeNull();
    expect(parseRoute('#/grafico/<script>')).toBeNull();
    expect(parseRoute('#/otra')).toBeNull();
  });

  it('ida y vuelta', () => {
    const r = { view: 'chart' as const, exchange: 'BINANCE', symbol: 'PEPEUSDT', tf: '4h' as const };
    expect(parseRoute(formatRoute(r))).toEqual(r);
    expect(formatRoute({ view: 'markets' })).toBe('#/mercados');
  });

  it('bolsa de EE. UU. y divisas (la "/" va codificada)', () => {
    for (const r of [
      { view: 'chart' as const, exchange: 'US', symbol: 'AAPL', tf: '1d' as const },
      { view: 'chart' as const, exchange: 'US', symbol: 'BRK.B' },
      { view: 'chart' as const, exchange: 'US', symbol: 'F' },
      { view: 'chart' as const, exchange: 'FX', symbol: 'EUR/USD', tf: '1h' as const },
    ]) {
      expect(parseRoute(formatRoute(r))).toEqual(r);
    }
    expect(formatRoute({ view: 'chart', exchange: 'FX', symbol: 'EUR/USD' })).toBe('#/grafico/FX:EUR%2FUSD');
    // Enlace escrito a mano con la "/" sin codificar.
    expect(parseRoute('#/grafico/fx:eur/usd')).toMatchObject({ exchange: 'FX', symbol: 'EUR/USD' });
    expect(parseRoute('#/grafico/FX:EURUSD')).toBeNull();
    expect(parseRoute('#/grafico/NASDAQ:AAPL')).toBeNull();
  });
});
