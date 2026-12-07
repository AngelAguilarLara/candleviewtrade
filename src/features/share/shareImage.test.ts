import { describe, expect, it } from 'vitest';
import { shareFileName } from './shareImage';

describe('shareFileName', () => {
  it('nombre de archivo seguro, con la fecha', () => {
    expect(shareFileName('BTC/USDT', new Date(2026, 11, 7))).toBe('candleviewtrade-btc-usdt-20261207.png');
    expect(shareFileName('EUR/USD', new Date(2026, 0, 3))).toBe('candleviewtrade-eur-usd-20260103.png');
    expect(shareFileName('///', new Date(2026, 0, 3))).toBe('candleviewtrade-grafico-20260103.png');
  });
});
