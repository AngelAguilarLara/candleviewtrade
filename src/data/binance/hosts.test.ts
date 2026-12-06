import { describe, expect, it, vi } from 'vitest';
import { onBinanceHostChange, resolveBinanceHost } from './hosts';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

const ok = () => Promise.resolve(new Response('{}', { status: 200 }));
const fail = () => Promise.reject(new TypeError('Failed to fetch'));

describe('resolveBinanceHost', () => {
  it('usa binance.com si responde', async () => {
    const f = vi.fn(ok);
    const host = await resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() });
    expect(host.id).toBe('binance');
    // Principal y espejo se sondean a la vez; Binance.US no se toca.
    expect(f).toHaveBeenCalledTimes(2);
    expect(f.mock.calls.some((args: unknown[]) => String(args[0]).includes('binance.us'))).toBe(false);
  });

  it('prefiere binance.com aunque el espejo responda antes', async () => {
    const f = vi.fn((url: string) =>
      url.includes('api.binance.com') ? new Promise<Response>((r) => setTimeout(() => r(new Response('{}')), 30)) : ok(),
    );
    const host = await resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() });
    expect(host.id).toBe('binance');
  });

  it('salta al espejo si binance.com falla (CORS opaco / 451)', async () => {
    const f = vi.fn((url: string) => (url.includes('api.binance.com') ? fail() : ok()));
    const host = await resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() });
    expect(host.id).toBe('binance-vision');
  });

  it('acaba en Binance.US si los dos primeros fallan', async () => {
    const f = vi.fn((url: string) => (url.includes('binance.us') ? ok() : fail()));
    const host = await resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() });
    expect(host.id).toBe('binance-us');
  });

  it('respuesta HTTP no OK cuenta como fallo', async () => {
    const f = vi.fn((url: string) =>
      url.includes('api.binance.com') ? Promise.resolve(new Response('', { status: 451 })) : ok(),
    );
    const host = await resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() });
    expect(host.id).toBe('binance-vision');
  });

  it('recuerda el ganador 24 h sin volver a sondear', async () => {
    const storage = memoryStorage();
    let now = 1_000_000;
    const f1 = vi.fn((url: string) => (url.includes('api.binance.com') ? fail() : ok()));
    await resolveBinanceHost({ fetch: f1 as unknown as typeof fetch, storage, now: () => now });

    const f2 = vi.fn(ok);
    now += 23 * 60 * 60 * 1000;
    const cached = await resolveBinanceHost({ fetch: f2 as unknown as typeof fetch, storage, now: () => now });
    expect(cached.id).toBe('binance-vision');
    expect(f2).not.toHaveBeenCalled();

    now += 2 * 60 * 60 * 1000;
    const fresh = await resolveBinanceHost({ fetch: f2 as unknown as typeof fetch, storage, now: () => now });
    expect(fresh.id).toBe('binance');
  });

  it('Binance.US (otro mercado) solo se recuerda 1 h', async () => {
    const storage = memoryStorage();
    let now = 1_000_000;
    const f1 = vi.fn((url: string) => (url.includes('binance.us') ? ok() : fail()));
    await resolveBinanceHost({ fetch: f1 as unknown as typeof fetch, storage, now: () => now });
    now += 30 * 60 * 1000;
    const f2 = vi.fn(ok);
    expect((await resolveBinanceHost({ fetch: f2 as unknown as typeof fetch, storage, now: () => now })).id).toBe('binance-us');
    expect(f2).not.toHaveBeenCalled();
    now += 31 * 60 * 1000;
    expect((await resolveBinanceHost({ fetch: f2 as unknown as typeof fetch, storage, now: () => now })).id).toBe('binance');
  });

  it('avisa cuando cambia el host elegido (no al repetir el mismo)', async () => {
    const seen: string[] = [];
    const storage = memoryStorage();
    // Punto de partida conocido (el estado del módulo puede venir de otro test) antes de escuchar.
    await resolveBinanceHost({ fetch: vi.fn(ok) as unknown as typeof fetch, storage: memoryStorage() });
    const off = onBinanceHostChange((h) => seen.push(h.id));
    await resolveBinanceHost({ fetch: vi.fn(ok) as unknown as typeof fetch, storage });
    const f = vi.fn((url: string) => (url.includes('api.binance.com') ? fail() : ok()));
    await resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() });
    off();
    expect(seen).toEqual(['binance-vision']);
  });

  it('lanza error si ninguno responde', async () => {
    const f = vi.fn(fail);
    await expect(
      resolveBinanceHost({ fetch: f as unknown as typeof fetch, storage: memoryStorage() }),
    ).rejects.toThrow(/ninguna fuente/);
  });
});
