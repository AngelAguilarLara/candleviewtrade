import { describe, expect, it } from 'vitest';
import { cryptoName, marketDescription, topicSuggestions } from './marketNames';

describe('marketDescription (qué se está mirando, en palabras)', () => {
  it('cripto en USDT: nombre y "dólares digitales"', () => {
    expect(marketDescription('crypto', 'BTC', 'USDT')).toEqual({
      name: 'Bitcoin',
      priceIn: 'en dólares digitales (USDT)',
      quoteIsDigitalDollar: true,
    });
  });
  it('cripto en euros o en otra cripto', () => {
    expect(marketDescription('crypto', 'ETH', 'EUR').priceIn).toBe('en euros');
    expect(marketDescription('crypto', 'ETH', 'BTC').priceIn).toBe('en Bitcoin');
  });
  it('cripto poco conocida: sin nombre inventado', () => {
    expect(marketDescription('crypto', 'ZZZ', 'USDT').name).toBeNull();
    expect(cryptoName('ZZZ')).toBeNull();
  });
  it('divisas: "cuántos X vale 1 Y" (singular y plural bien puestos)', () => {
    expect(marketDescription('fx', 'EUR', 'USD').name).toBe('Cuántos dólares vale 1 euro');
    expect(marketDescription('fx', 'USD', 'JPY').name).toBe('Cuántos yenes vale 1 dólar');
    expect(marketDescription('fx', 'XXX', 'USD').name).toBeNull();
  });
  it('acciones', () => {
    expect(marketDescription('us', 'AAPL', '')).toMatchObject({ name: 'Acción o fondo de EE. UU.', priceIn: 'en dólares' });
  });
});

describe('topicSuggestions (palabras comunes → mercados disponibles)', () => {
  it('sin tildes, mayúsculas ni espacios', () => {
    expect(topicSuggestions('Petróleo').map((s) => s.id)).toEqual(['US:USO']);
    expect(topicSuggestions('S&P 500').map((s) => s.id)).toEqual(['US:SPY']);
    expect(topicSuggestions('IBEX').map((s) => s.id)).toEqual(['US:EWP']);
    expect(topicSuggestions('oro').map((s) => s.id)).toEqual(['US:GLD']);
  });
  it('principio de palabra desde 3 letras; nada con 1 letra', () => {
    expect(topicSuggestions('nas').map((s) => s.id)).toEqual(['US:QQQ']);
    expect(topicSuggestions('o')).toEqual([]);
    expect(topicSuggestions('bitcoin')).toEqual([]);
  });
});
