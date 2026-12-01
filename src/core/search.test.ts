import { describe, expect, it } from 'vitest';
import { parseQuery, searchSymbols } from './search';
import type { SymbolMeta } from './types';

const sym = (base: string, quote: string): SymbolMeta => ({
  symbol: base + quote,
  base,
  quote,
  precision: 2,
  minMove: 0.01,
});

const LIST = [
  sym('BTC', 'USDT'),
  sym('BTC', 'EUR'),
  sym('BTC', 'USDC'),
  sym('WBTC', 'USDT'),
  sym('WBTC', 'BTC'),
  sym('ETH', 'BTC'),
  sym('ETH', 'USDT'),
  sym('ETHFI', 'USDT'),
  sym('SOL', 'USDT'),
  sym('PEPE', 'USDT'),
];

const names = (r: SymbolMeta[]) => r.map((s) => s.symbol);

describe('parseQuery', () => {
  it('normaliza separadores, mayúsculas y prefijo de mercado', () => {
    expect(parseQuery(' btc/usdt ')).toEqual({ compact: 'BTCUSDT', base: 'BTC', quote: 'USDT' });
    expect(parseQuery('BINANCE:ethbtc').compact).toBe('ETHBTC');
    expect(parseQuery('eth-usdc')).toMatchObject({ base: 'ETH', quote: 'USDC' });
    expect(parseQuery('Bitcoin').alias).toBe('BTC');
  });
});

describe('searchSymbols', () => {
  it('vacío no devuelve nada', () => {
    expect(searchSymbols(LIST, '   ')).toEqual([]);
  });

  it('la base exacta va primero, con USDT por delante', () => {
    const r = names(searchSymbols(LIST, 'btc'));
    expect(r.slice(0, 3)).toEqual(['BTCUSDT', 'BTCUSDC', 'BTCEUR']);
    // WBTC solo "contiene" btc: después de los BTC.
    expect(r.indexOf('WBTCUSDT')).toBeGreaterThan(2);
  });

  it('el símbolo exacto gana aunque la cotización sea menos líquida', () => {
    expect(names(searchSymbols(LIST, 'ethbtc'))[0]).toBe('ETHBTC');
    expect(names(searchSymbols(LIST, 'eth/btc'))[0]).toBe('ETHBTC');
  });

  it('prefijo de símbolo: "ETHU" → ETHUSDT', () => {
    expect(names(searchSymbols(LIST, 'ethu'))[0]).toBe('ETHUSDT');
  });

  it('busca por nombre', () => {
    expect(names(searchSymbols(LIST, 'bitcoin'))[0]).toBe('BTCUSDT');
    expect(names(searchSymbols(LIST, 'ethereum'))[0]).toBe('ETHUSDT');
  });

  it('desempata por volumen dentro del mismo nivel', () => {
    const volume = new Map([
      ['ETHFIUSDT', 10],
      ['ETHUSDT', 5],
    ]);
    // "ET" es prefijo de base para ETH y ETHFI; ambos USDT → decide el volumen.
    const r = names(searchSymbols(LIST, 'et', { volume })).filter((s) => s.endsWith('USDT'));
    expect(r.slice(0, 2)).toEqual(['ETHFIUSDT', 'ETHUSDT']);
  });

  it('respeta el límite', () => {
    expect(searchSymbols(LIST, 'btc', { limit: 2 })).toHaveLength(2);
  });
});
