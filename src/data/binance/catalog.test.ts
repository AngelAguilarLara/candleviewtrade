import { describe, expect, it, vi } from 'vitest';
import { compactCatalog, expandCatalog, loadCatalog } from './catalog';
import { BINANCE_HOSTS } from './hosts';

const raw = [
  { symbol: 'BTCUSDT', status: 'TRADING', baseAsset: 'BTC', quoteAsset: 'USDT', filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.01000000' }] },
  { symbol: 'OLDBTC', status: 'BREAK', baseAsset: 'OLD', quoteAsset: 'BTC', filters: [] },
  { symbol: 'PEPEUSDT', status: 'TRADING', baseAsset: 'PEPE', quoteAsset: 'USDT', filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.00000001' }] },
];

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('catálogo', () => {
  it('compacta solo los símbolos en TRADING y recupera la precisión', () => {
    const rows = compactCatalog(raw);
    expect(rows.map((r) => r[0])).toEqual(['BTCUSDT', 'PEPEUSDT']);
    const meta = expandCatalog(rows);
    expect(meta[0]).toEqual({ symbol: 'BTCUSDT', base: 'BTC', quote: 'USDT', precision: 2, minMove: 0.01 });
    expect(meta[1].precision).toBe(8);
  });

  it('usa la caché 24 h y vuelve a pedir al caducar', async () => {
    const host = BINANCE_HOSTS[0];
    const storage = memStorage();
    const fetch = vi.fn(async () => new Response(JSON.stringify({ symbols: raw })));
    let now = 1_000;
    const deps = { fetch, storage, now: () => now };

    expect(await loadCatalog(host, deps)).toHaveLength(2);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(storage.m.has('cvt:catalog:binance')).toBe(true);

    await loadCatalog(host, deps);
    expect(fetch).toHaveBeenCalledTimes(1);

    now += 25 * 60 * 60 * 1000;
    await loadCatalog(host, deps);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('propaga el error HTTP', async () => {
    const fetch = vi.fn(async () => new Response('x', { status: 418 }));
    await expect(loadCatalog(BINANCE_HOSTS[0], { fetch, storage: null })).rejects.toThrow('418');
  });
});
