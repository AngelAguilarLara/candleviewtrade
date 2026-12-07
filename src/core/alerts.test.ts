import { describe, expect, it } from 'vitest';
import { alertDirection, distance, isTriggered, parseUserPrice, triggeredAlerts, type PriceAlert } from './alerts';

const alert = (target: number, from: number, market = 'BINANCE:BTCUSDT'): PriceAlert => ({
  id: `${market}-${target}`,
  market,
  label: 'BTC/USDT',
  target,
  direction: alertDirection(target, from)!,
  from,
  createdAt: 0,
});

describe('avisos de precio', () => {
  it('la dirección sale del precio actual', () => {
    expect(alertDirection(50_000, 48_000)).toBe('up');
    expect(alertDirection(45_000, 48_000)).toBe('down');
    expect(alertDirection(48_000, 48_000)).toBeNull();
    expect(alertDirection(0, 48_000)).toBeNull();
    expect(alertDirection(50_000, 0)).toBeNull();
  });

  it('salta al llegar o pasarse, en su dirección', () => {
    const up = alert(50_000, 48_000);
    expect(isTriggered(up, 49_999)).toBe(false);
    expect(isTriggered(up, 50_000)).toBe(true);
    expect(isTriggered(up, 51_000)).toBe(true);
    const down = alert(45_000, 48_000);
    expect(isTriggered(down, 45_001)).toBe(false);
    expect(isTriggered(down, 44_000)).toBe(true);
    expect(isTriggered(down, NaN)).toBe(false);
  });

  it('solo los mercados con precio', () => {
    const a = alert(50_000, 48_000);
    const b = alert(1.2, 1.1, 'FX:EUR/USD');
    expect(triggeredAlerts([a, b], new Map([['BINANCE:BTCUSDT', 50_100]]))).toEqual([a]);
    expect(triggeredAlerts([a, b], new Map())).toEqual([]);
  });

  it('distancia en %', () => {
    expect(distance(alert(50_000, 48_000), 40_000)).toBeCloseTo(0.25, 9);
  });

  it('lee precios escritos a la española (y con punto decimal)', () => {
    expect(parseUserPrice('50.000')).toBe(50_000);
    expect(parseUserPrice('1.234,5')).toBe(1234.5);
    expect(parseUserPrice('0,00001234')).toBe(0.00001234);
    expect(parseUserPrice('1.08')).toBe(1.08);
    expect(parseUserPrice('0.5')).toBe(0.5);
    expect(parseUserPrice('1.000.000')).toBe(1_000_000);
    expect(parseUserPrice(' 47 500 ')).toBe(47_500);
    expect(parseUserPrice('')).toBeNull();
    expect(parseUserPrice('abc')).toBeNull();
    expect(parseUserPrice('-5')).toBeNull();
    expect(parseUserPrice('0')).toBeNull();
  });
});
