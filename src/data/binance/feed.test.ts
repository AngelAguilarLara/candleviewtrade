import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Candle } from '../../core/types';
import type { CachedSeries } from '../cache/db';
import { BinanceFeed, NET_FAILURES_TO_FORGET, UNAVAILABLE_TEXT, errorText, retryDelay, type FeedDeps, type FeedHandlers } from './feed';
import { BinanceHttpError } from './rest';
import { BINANCE_HOSTS } from './hosts';

const HOST = BINANCE_HOSTS[0];
const c = (t: number, v = 1): Candle => ({ time: t, open: 1, high: 2, low: 0.5, close: 1.5, volume: v });

class FakeWS {
  static instances: FakeWS[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readyState = 0;
  constructor(public url: string) {
    FakeWS.instances.push(this);
  }
  close() {
    this.readyState = 3;
  }
  send() {}
}

function cached(candles: Candle[], hostId = HOST.id): CachedSeries {
  return { key: 'k', v: 1, hostId, meta: null, candles, savedAt: 1234, lastAccess: 1234 };
}

function setup(deps: Partial<FeedDeps>) {
  const calls: string[] = [];
  const h: FeedHandlers = {
    onHistory: vi.fn((cs, info) => calls.push(`history:${cs.length}:${info.stale ? 'stale' : 'fresh'}`)),
    onCandles: vi.fn((cs) => calls.push(`candles:${cs.map((x: Candle) => x.time).join(',')}`)),
    onStatus: vi.fn((s) => calls.push(`status:${s}`)),
    onError: vi.fn(() => calls.push('error')),
    onFresh: vi.fn(() => calls.push('fresh')),
    onMeta: vi.fn(),
  };
  const full: Partial<FeedDeps> = {
    resolveHost: async () => HOST,
    forgetHost: vi.fn(),
    fetchMeta: async () => ({ symbol: 'BTCUSDT', base: 'BTC', quote: 'USDT', precision: 2, minMove: 0.01 }),
    fetchTicker: async () => ({ last: 1, open: 1, high: 1, low: 1, quoteVolume: 1 }),
    WebSocketImpl: FakeWS as unknown as typeof WebSocket,
    isOnline: () => true,
    ...deps,
  };
  const feed = new BinanceFeed('BTCUSDT', '1m', h, null, full);
  return { feed, h, calls, deps: full };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  FakeWS.instances = [];
});
afterEach(() => {
  vi.useRealTimers();
});

describe('BinanceFeed', () => {
  it('con caché y red: pinta lo guardado, se pone al día hacia delante y abre el WS después', async () => {
    const fetchKlines = vi.fn(async (_h: unknown, _s: unknown, _tf: unknown, o?: { startTime?: number }) =>
      o?.startTime === 120_000 ? [c(120, 5), c(180)] : [],
    );
    const { calls, feed } = setup({ readCache: async () => cached([c(60), c(120)]), fetchKlines });
    for (let i = 0; i < 5; i++) await flush();
    expect(calls.slice(0, 3)).toEqual(['status:connecting', 'history:2:stale', 'candles:120,180']);
    expect(calls).toContain('fresh');
    expect(fetchKlines).toHaveBeenCalledTimes(1); // solo la puesta al día, sin recarga de 1000
    expect(FakeWS.instances).toHaveLength(1);
    feed.stop();
  });

  it('caché de otro host → recarga completa (no se mezclan precios)', async () => {
    const fetchKlines = vi.fn(async () => [c(60), c(120), c(180)]);
    const { calls, feed } = setup({ readCache: async () => cached([c(60)], 'binance-us'), fetchKlines });
    for (let i = 0; i < 5; i++) await flush();
    expect(calls).toContain('history:3:fresh');
    feed.stop();
  });

  it('sin red con caché: sigue mostrando lo guardado, "sin conexión", no olvida el host y reintenta', async () => {
    vi.useFakeTimers();
    let online = false;
    const fetchKlines = vi.fn(async () => {
      if (!online) throw new TypeError('Failed to fetch');
      return [c(120), c(180)];
    });
    const forgetHost = vi.fn();
    const { calls, feed } = setup({
      readCache: async () => cached([c(60), c(120)]),
      fetchKlines,
      forgetHost,
      isOnline: () => online,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toContain('history:2:stale');
    expect(calls).toContain('status:offline');
    expect(calls).not.toContain('error');
    expect(forgetHost).not.toHaveBeenCalled();
    expect(FakeWS.instances).toHaveLength(0);

    online = true;
    await vi.advanceTimersByTimeAsync(2100); // primer reintento (≤ 2 s)
    expect(calls).toContain('candles:120,180');
    expect(calls).toContain('fresh');
    expect(FakeWS.instances).toHaveLength(1);
    feed.stop();
  });

  it('sin red y sin caché: error para la tarjeta de reintento', async () => {
    const { calls, feed } = setup({
      readCache: async () => null,
      fetchKlines: async () => {
        throw new TypeError('Failed to fetch');
      },
      isOnline: () => false,
    });
    for (let i = 0; i < 5; i++) await flush();
    expect(calls).toContain('error');
    feed.stop();
  });

  it('error HTTP (no de red, no de límite) sí olvida el host', async () => {
    const forgetHost = vi.fn();
    const { feed } = setup({
      readCache: async () => null,
      fetchKlines: async () => {
        throw new BinanceHttpError(403, null, null, 'HTTP 403');
      },
      forgetHost,
    });
    for (let i = 0; i < 5; i++) await flush();
    expect(forgetHost).toHaveBeenCalled();
    feed.stop();
  });

  it('mercado que ya no existe (-1121): texto llano, no reintenta ni olvida el host', async () => {
    vi.useFakeTimers();
    const forgetHost = vi.fn();
    const fetchKlines = vi.fn(async () => {
      throw new BinanceHttpError(400, -1121, null, 'Invalid symbol.');
    });
    const { h, feed } = setup({ readCache: async () => cached([c(60)]), fetchKlines, forgetHost });
    await vi.advanceTimersByTimeAsync(0);
    expect(h.onError).toHaveBeenCalledWith(UNAVAILABLE_TEXT);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetchKlines).toHaveBeenCalledTimes(1);
    expect(forgetHost).not.toHaveBeenCalled();
    feed.stop();
  });

  it('"no existe" en Binance.US: vuelve a elegir host una vez antes de darlo por retirado', async () => {
    vi.useFakeTimers();
    const forgetHost = vi.fn();
    const us = BINANCE_HOSTS.find((h) => h.id === 'binance-us')!;
    const fetchKlines = vi.fn(async () => {
      throw new BinanceHttpError(400, -1121, null, 'Invalid symbol.');
    });
    const { h, feed } = setup({ readCache: async () => null, resolveHost: async () => us, fetchKlines, forgetHost });
    await vi.advanceTimersByTimeAsync(0);
    expect(forgetHost).toHaveBeenCalledTimes(1);
    expect(h.onError).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(h.onError).toHaveBeenCalledWith(UNAVAILABLE_TEXT);
    feed.stop();
  });

  it('límite de Binance (429): no olvida el host y espera al menos 1 min', async () => {
    vi.useFakeTimers();
    const forgetHost = vi.fn();
    const fetchKlines = vi.fn(async () => {
      throw new BinanceHttpError(429, -1003, 10, 'Too many requests');
    });
    const { feed } = setup({ readCache: async () => null, fetchKlines, forgetHost });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchKlines).toHaveBeenCalledTimes(1);
    // Retry-After de 10 s, pero con límite se espera al menos 1 min (la cabecera casi nunca es legible por CORS).
    await vi.advanceTimersByTimeAsync(59_000);
    expect(fetchKlines).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_100);
    expect(fetchKlines).toHaveBeenCalledTimes(2);
    expect(forgetHost).not.toHaveBeenCalled();
    feed.stop();
  });

  it(`"error de red" ${NET_FAILURES_TO_FORGET} veces seguidas con conexión (bloqueo por país): vuelve a elegir host`, async () => {
    vi.useFakeTimers();
    const forgetHost = vi.fn();
    const fetchKlines = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const { feed } = setup({ readCache: async () => cached([c(60)]), fetchKlines, forgetHost });
    // Avanza hasta el intento n (los reintentos tienen jitter: se espera a que ocurra, no un tiempo fijo).
    const untilAttempt = async (n: number) => {
      while (fetchKlines.mock.calls.length < n) await vi.advanceTimersByTimeAsync(500);
    };
    await untilAttempt(NET_FAILURES_TO_FORGET - 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(forgetHost).not.toHaveBeenCalled();
    await untilAttempt(NET_FAILURES_TO_FORGET);
    await vi.advanceTimersByTimeAsync(0);
    expect(forgetHost).toHaveBeenCalledTimes(1);
    feed.stop();
  });

  it('los errores nunca enseñan la URL ni el código en crudo', () => {
    expect(errorText(new BinanceHttpError(503, null, null, 'HTTP 503'))).not.toMatch(/https?:/);
    expect(errorText(new TypeError('Failed to fetch'))).toMatch(/Se reintentará/);
  });

  it('histórico antiguo sin conexión: lanza error (el gráfico reintenta), no lista vacía', async () => {
    const { feed } = setup({
      readCache: async () => cached([c(60), c(120)]),
      fetchKlines: async () => {
        throw new TypeError('Failed to fetch');
      },
      isOnline: () => false,
    });
    for (let i = 0; i < 5; i++) await flush();
    await expect(feed.loadOlder(60)).rejects.toThrow();
    feed.stop();
  });

  it('ticker: llega por @ticker y una foto REST más vieja no pisa la del WS', async () => {
    let resolveRest: (t: import('../../core/types').Ticker24h) => void = () => {};
    const onTicker = vi.fn();
    const { feed, h } = setup({
      readCache: async () => null,
      fetchKlines: async () => [c(60)],
      fetchTicker: () => new Promise((r) => (resolveRest = r)),
    });
    h.onTicker = onTicker;
    for (let i = 0; i < 5; i++) await flush();
    const ws = FakeWS.instances[0];
    expect(ws.url).toContain('btcusdt@ticker');
    const data = { e: '24hrTicker', c: '2', o: '1', h: '3', l: '1', q: '9', v: '4', w: '1.8', n: 7, C: 2000 };
    ws.onmessage?.({ data: JSON.stringify({ stream: 'btcusdt@ticker', data }) });
    resolveRest({ last: 1.5, open: 1, high: 3, low: 1, quoteVolume: 8, closeTime: 1000 });
    await flush();
    expect(onTicker).toHaveBeenCalledTimes(1);
    expect(onTicker.mock.calls[0][0]).toMatchObject({ last: 2, vwap: 1.8, count: 7 });
    feed.stop();
  });

  it('petición colgada: tras el tope de tiempo pasa a "sin conexión", no olvida el host y reintenta', async () => {
    vi.useFakeTimers();
    const forgetHost = vi.fn();
    const fetchKlines = vi.fn(
      (_h: unknown, _s: unknown, _tf: unknown, o?: { signal?: AbortSignal }) =>
        new Promise<Candle[]>((_r, reject) =>
          o?.signal?.addEventListener('abort', () => reject(o.signal!.reason ?? new DOMException('x', 'AbortError'))),
        ),
    );
    const { calls, feed } = setup({ readCache: async () => cached([c(60)]), fetchKlines, forgetHost });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).not.toContain('status:offline');
    await vi.advanceTimersByTimeAsync(20_100);
    expect(calls).toContain('status:offline');
    expect(forgetHost).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2100);
    expect(fetchKlines).toHaveBeenCalledTimes(2);
    feed.stop();
  });
});

describe('retryDelay', () => {
  it('2 s, 4 s… hasta 30 s (con jitter 50–100 %)', () => {
    expect(retryDelay(0, () => 1)).toBe(2000);
    expect(retryDelay(1, () => 1)).toBe(4000);
    expect(retryDelay(10, () => 1)).toBe(30_000);
    expect(retryDelay(0, () => 0)).toBe(1000);
  });
});
