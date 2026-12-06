// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearNewsFailures, loadSpanishNews, resetNewsMemory } from './newsFeed';
import { clearCache } from '../cache/db';

const rss = (title: string) =>
  `<?xml version="1.0"?><rss><channel><item><title>${title}</title><link>https://elpais.com/economia/${encodeURIComponent(title)}.html</link><pubDate>Fri, 04 Dec 2026 16:00:00 GMT</pubDate></item></channel></rss>`;

/** Respuesta de los dos feeds con el titular dado (o un fallo). */
const ok = (title: string) => () => Promise.resolve(new Response(rss(title), { status: 200 }));
const fail = () => Promise.reject(new TypeError('Failed to fetch'));

const T0 = Date.parse('2026-12-04T17:00:00Z');

describe('newsFeed (caché de noticias)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    resetNewsMemory();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('si falla la red con una copia caducada en memoria, se marca como guardada (no "al día")', async () => {
    vi.stubGlobal('fetch', vi.fn(ok('Uno')));
    const a = await loadSpanishNews();
    expect(a.items.map((n) => n.title)).toEqual(['Uno']);
    expect(a.savedAt).toBeNull();

    vi.setSystemTime(T0 + 11 * 60_000);
    vi.stubGlobal('fetch', vi.fn(fail));
    const b = await loadSpanishNews();
    expect(b.items.map((n) => n.title)).toEqual(['Uno']);
    expect(b.savedAt).toBe(T0);
    expect(b.failed).toBe(false);
  });

  it('una página que no es RSS (wifi con acceso, error del CDN) no pisa la copia buena', async () => {
    vi.stubGlobal('fetch', vi.fn(ok('Bueno')));
    await loadSpanishNews();
    vi.setSystemTime(T0 + 11 * 60_000);
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html><body>Acepta las condiciones</body></html>', { status: 200 }))));
    const r = await loadSpanishNews();
    expect(r.items.map((n) => n.title)).toEqual(['Bueno']);
    expect(r.savedAt).toBe(T0);
  });

  it('tras un fallo no se reintenta en cada montaje (espera 1 min)', async () => {
    vi.stubGlobal('fetch', vi.fn(ok('Uno')));
    await loadSpanishNews();
    vi.setSystemTime(T0 + 11 * 60_000);
    const f = vi.fn(fail);
    vi.stubGlobal('fetch', f);
    await loadSpanishNews();
    const calls = f.mock.calls.length;
    await loadSpanishNews();
    expect(f.mock.calls.length).toBe(calls);
    vi.setSystemTime(T0 + 12 * 60_000 + 1);
    await loadSpanishNews();
    expect(f.mock.calls.length).toBeGreaterThan(calls);
  });

  it('"Borrar caché" durante una descarga: lo que llega después no se guarda en memoria', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.stubGlobal('fetch', vi.fn(async () => {
      await gate;
      return new Response(rss('Viejo'), { status: 200 });
    }));
    const p = loadSpanishNews();
    resetNewsMemory();
    release();
    await p;
    vi.stubGlobal('fetch', vi.fn(ok('Nuevo')));
    const r = await loadSpanishNews();
    expect(r.items.map((n) => n.title)).toEqual(['Nuevo']);
  });
});

describe('newsFeed (estados y antigüedad)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    resetNewsMemory();
    await clearCache(); // sin copias guardadas de los tests anteriores
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sin copia guardada, un fallo tampoco se reintenta en cada montaje', async () => {
    const f = vi.fn(fail);
    vi.stubGlobal('fetch', f);
    const a = await loadSpanishNews();
    expect(a.failed).toBe(true);
    const calls = f.mock.calls.length;
    await loadSpanishNews();
    expect(f.mock.calls.length).toBe(calls);
    vi.setSystemTime(T0 + 61_000);
    await loadSpanishNews();
    expect(f.mock.calls.length).toBeGreaterThan(calls);
  });

  it('distingue "sin conexión" de "el medio no responde"', async () => {
    vi.stubGlobal('fetch', vi.fn(fail));
    vi.stubGlobal('navigator', { onLine: false });
    expect((await loadSpanishNews()).reason).toBe('offline');
    resetNewsMemory();
    vi.stubGlobal('navigator', { onLine: true });
    expect((await loadSpanishNews()).reason).toBe('error');
  });

  it('si un medio falla y el otro no: se ve lo que hay, marcado como incompleto', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => (url.includes('mercados-financieros') ? fail() : ok('Portada')())),
    );
    const r = await loadSpanishNews();
    expect(r.failed).toBe(false);
    expect(r.partial).toBe(true);
    expect(r.items.map((n) => n.title)).toEqual(['Portada']);
  });

  it('no enseña titulares de hace más de 72 h', async () => {
    vi.stubGlobal('fetch', vi.fn(ok('Viejo')));
    vi.setSystemTime(T0 + 73 * 3600_000);
    const r = await loadSpanishNews();
    expect(r.failed).toBe(false);
    expect(r.items).toEqual([]);
  });
});

describe('newsFeed (copia guardada y vuelta de la red)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    resetNewsMemory();
    await clearCache();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('un medio que falla pero tiene copia: no es "incompleto", se marca como guardado', async () => {
    vi.stubGlobal('fetch', vi.fn(ok('Uno')));
    await loadSpanishNews();
    vi.setSystemTime(T0 + 11 * 60_000);
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => (url.includes('mercados-financieros') ? fail() : ok('Dos')())),
    );
    const r = await loadSpanishNews();
    expect(r.partial).toBe(false);
    expect(r.savedAt).toBe(T0);
    expect(r.items.map((n) => n.title).sort()).toEqual(['Dos', 'Uno']);
  });

  it('al volver la red se reintenta sin esperar al minuto', async () => {
    const f = vi.fn(fail);
    vi.stubGlobal('fetch', f);
    await loadSpanishNews();
    const calls = f.mock.calls.length;
    clearNewsFailures();
    await loadSpanishNews();
    expect(f.mock.calls.length).toBeGreaterThan(calls);
  });
});
