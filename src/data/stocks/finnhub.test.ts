import { describe, expect, it, vi } from 'vitest';
import { finnhubSymbol, parseFinnhubMessage, redact, testFinnhubKey } from './finnhub';

describe('finnhub', () => {
  it('símbolos', () => {
    expect(finnhubSymbol('us', 'AAPL')).toBe('AAPL');
    expect(finnhubSymbol('us', 'BRK.B')).toBe('BRK.B');
    expect(finnhubSymbol('fx', 'EUR/USD')).toBe('OANDA:EUR_USD');
  });

  it('mensajes del WebSocket', () => {
    expect(parseFinnhubMessage('{"type":"ping"}')).toEqual({ type: 'ping' });
    expect(parseFinnhubMessage('{"type":"error","msg":"Subscribing to too many symbols"}')).toEqual({
      type: 'error',
      msg: 'Subscribing to too many symbols',
    });
    expect(
      parseFinnhubMessage(
        '{"type":"trade","data":[{"s":"AAPL","p":231.42,"t":1764700000123,"v":10,"c":["1"]},{"s":"AAPL","p":-1,"t":1,"v":1},{"s":"OANDA:EUR_USD","p":1.08,"t":1764700000200}]}',
      ),
    ).toEqual({
      type: 'trade',
      trades: [
        { s: 'AAPL', p: 231.42, t: 1764700000123, v: 10 },
        { s: 'OANDA:EUR_USD', p: 1.08, t: 1764700000200, v: 0 },
      ],
    });
    expect(parseFinnhubMessage('no es json')).toEqual({ type: 'other' });
  });

  it('nunca deja la clave en un texto', () => {
    expect(redact('wss://ws.finnhub.io?token=abc123 cerrado')).toBe('wss://ws.finnhub.io?token=*** cerrado');
    expect(redact('https://finnhub.io/api/v1/quote?symbol=AAPL&token=XYZ')).toBe('https://finnhub.io/api/v1/quote?symbol=AAPL&token=***');
  });

  it('valida la clave con /quote', async () => {
    const ok = vi.fn(async () => new Response('{"c":231.4,"pc":230}', { status: 200 }));
    expect(await testFinnhubKey('k', ok)).toBe('ok');
    expect(String((ok.mock.calls[0] as unknown[])[0])).toContain('token=k');
    expect(await testFinnhubKey('k', async () => new Response('{"error":"Invalid API key."}', { status: 401 }))).toBe('invalid');
    expect(await testFinnhubKey('k', async () => new Response('{}', { status: 429 }))).toBe('limit');
    expect(
      await testFinnhubKey('k', async () => {
        throw new TypeError('Failed to fetch');
      }),
    ).toBe('network');
  });
});
