import { afterEach, describe, expect, it, vi } from 'vitest';
import { BINANCE_HOSTS } from './hosts';
import { BinanceHttpError, fetchKlines } from './rest';

const HOST = BINANCE_HOSTS[0];

afterEach(() => {
  vi.unstubAllGlobals();
});

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers })),
  );
}

async function errorOf(p: Promise<unknown>): Promise<BinanceHttpError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof BinanceHttpError) return e;
    throw e;
  }
  throw new Error('no falló');
}

describe('errores HTTP de Binance', () => {
  it('símbolo no válido (-1121): badSymbol, con el mensaje de Binance y sin la URL', async () => {
    respond(400, { code: -1121, msg: 'Invalid symbol.' });
    const e = await errorOf(fetchKlines(HOST, 'NOPEUSDT', '1h'));
    expect(e.status).toBe(400);
    expect(e.code).toBe(-1121);
    expect(e.badSymbol).toBe(true);
    expect(e.rateLimited).toBe(false);
    expect(e.message).not.toMatch(/https?:/);
  });

  it('429 con Retry-After: rateLimited y la espera pedida', async () => {
    respond(429, { code: -1003, msg: 'Too many requests' }, { 'Retry-After': '12' });
    const e = await errorOf(fetchKlines(HOST, 'BTCUSDT', '1h'));
    expect(e.rateLimited).toBe(true);
    expect(e.retryAfter).toBe(12);
  });

  it('cuerpo no JSON (p. ej. página de error de un proxy): sigue siendo un error con su estado', async () => {
    respond(502, '<html>Bad gateway</html>');
    const e = await errorOf(fetchKlines(HOST, 'BTCUSDT', '1h'));
    expect(e.status).toBe(502);
    expect(e.code).toBeNull();
    expect(e.badSymbol).toBe(false);
  });
});
