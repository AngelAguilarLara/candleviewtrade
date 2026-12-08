import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeEntities, extractRss } from './rss';
import { decodeXml, handle, MAX_BYTES, readCapped, resetMemo, TTL_MS, type Deps } from './proxy';

const rss = (items: string, decl = '<?xml version="1.0" encoding="UTF-8"?>') => `${decl}<rss version="2.0"><channel><title>X</title>${items}</channel></rss>`;
const item = (title: string, link = 'https://www.expansion.com/mercados/a.html', extra = '') =>
  `<item><title>${title}</title><link>${link}</link><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate>${extra}<description><![CDATA[<p>Texto que no se copia</p><img src="x">]]></description></item>`;

describe('extractRss', () => {
  it('solo titular, enlace, fecha y temas (nunca la entradilla)', () => {
    const [n] = extractRss(rss(item('<![CDATA[El Ibex sube]]>', undefined, '<category><![CDATA[Bolsa]]></category><category>Ibex 35</category>')));
    expect(n).toEqual({ title: 'El Ibex sube', url: 'https://www.expansion.com/mercados/a.html', publishedAt: Date.UTC(2026, 11, 7, 10), tags: ['Bolsa', 'Ibex 35'] });
    expect(JSON.stringify(n)).not.toContain('Texto que no se copia');
  });

  it('entidades y etiquetas del titular se quedan como texto plano', () => {
    expect(decodeEntities('Caf&eacute; &amp; t&#233; &#x2019; &lt;b&gt;')).toBe('Caf&eacute; & té ’ <b>');
    const [n] = extractRss(rss(item('Bitcoin &#8220;rompe&#8221; &lt;script&gt;alert(1)&lt;/script&gt;')));
    expect(n.title).toBe('Bitcoin “rompe” alert(1)');
  });

  it('descarta enlaces que no son https, sin fecha o sin titular', () => {
    const items = item('ok') + item('http', 'http://www.expansion.com/a') + item('js', 'javascript:alert(1)') + item('');
    const bad = '<item><title>sin fecha</title><link>https://www.expansion.com/b</link></item>';
    expect(extractRss(rss(items + bad)).map((n) => n.title)).toEqual(['ok']);
  });

  it('usa guid si no hay link, y como mucho 60 titulares', () => {
    const g = '<item><title>g</title><guid isPermaLink="true">https://www.20minutos.es/g</guid><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate></item>';
    expect(extractRss(rss(g))[0].url).toBe('https://www.20minutos.es/g');
    expect(extractRss(rss(item('x').repeat(80)))).toHaveLength(60);
  });

  it('decodeXml respeta la codificación declarada', () => {
    const latin = new Uint8Array([...new TextEncoder().encode('<?xml version="1.0" encoding="ISO-8859-1"?><t>'), 0xe9, ...new TextEncoder().encode('</t>')]);
    expect(decodeXml(latin, 'application/xml')).toContain('<t>é</t>');
    expect(decodeXml(new TextEncoder().encode('<t>é</t>'), 'text/xml; charset=utf-8')).toBe('<t>é</t>');
  });
});

describe('/api/rss', () => {
  const NOW = Date.UTC(2026, 11, 8, 12);
  const ok = (body: string, type = 'application/rss+xml; charset=utf-8') => new Response(body, { status: 200, headers: { 'Content-Type': type } });
  let deps: Deps & { fetch: ReturnType<typeof vi.fn> };
  const get = (path: string, headers: Record<string, string> = {}) => handle(new Request(`https://app.example.workers.dev${path}`, { headers }), deps);

  beforeEach(() => {
    resetMemo();
    deps = { fetch: vi.fn(async () => ok(rss(item('Titular')))), now: () => NOW };
  });

  it('devuelve JSON (no el XML) con cabeceras que impiden ejecutarlo', async () => {
    const res = await get('/api/rss?f=expansion-mercados', { 'Sec-Fetch-Site': 'same-origin' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'none'; sandbox");
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=600');
    const body = await res.json();
    expect(body).toMatchObject({ feed: 'expansion-mercados', source: 'Expansión', items: [{ title: 'Titular' }] });
    expect(deps.fetch.mock.calls[0][0]).toBe('https://e00-expansion.uecdn.es/rss/mercados.xml');
    expect(deps.fetch.mock.calls[0][1]).toMatchObject({ redirect: 'manual' });
  });

  it('medio desconocido, otra ruta u otro método: error sin pedir nada fuera', async () => {
    expect((await get('/api/rss?f=https://evil.example/x')).status).toBe(400);
    expect((await get('/api/rss')).status).toBe(400);
    expect((await get('/api/otra')).status).toBe(404);
    expect((await handle(new Request('https://a.workers.dev/api/rss?f=cincodias', { method: 'POST' }), deps)).status).toBe(405);
    expect(deps.fetch).not.toHaveBeenCalled();
    const res = await get('/api/rss?f=nada');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('otras webs no pueden usarlo (Sec-Fetch-Site); abrirlo a mano sí', async () => {
    expect((await get('/api/rss?f=criptonoticias', { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await get('/api/rss?f=criptonoticias', { 'Sec-Fetch-Site': 'same-site' })).status).toBe(403);
    expect((await get('/api/rss?f=criptonoticias', { 'Sec-Fetch-Site': 'none' })).status).toBe(200);
  });

  it('redirecciones: solo dentro de los dominios del medio', async () => {
    deps.fetch.mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: 'https://169.254.169.254/latest' } }));
    expect((await get('/api/rss?f=eldiario-economia')).status).toBe(502);
    resetMemo();
    deps.fetch
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: '/rss/economia' } }))
      .mockResolvedValueOnce(ok(rss(item('Tras redirigir'))));
    const res = await get('/api/rss?f=eldiario-economia');
    expect(res.status).toBe(200);
    expect(deps.fetch.mock.calls.at(-1)?.[0]).toBe('https://www.eldiario.es/rss/economia');
  });

  it('no acepta lo que no es un RSS ni lo que pasa de 2 MB', async () => {
    deps.fetch.mockResolvedValueOnce(ok('<html>acceso</html>', 'text/html'));
    expect((await get('/api/rss?f=diariobitcoin')).status).toBe(502);
    await expect(readCapped(new Response(new Uint8Array(MAX_BYTES + 1)))).rejects.toThrow();
  });

  it('guarda 10 min en memoria; si el medio falla después, da la copia anterior', async () => {
    await get('/api/rss?f=beincrypto-es');
    await get('/api/rss?f=beincrypto-es');
    expect(deps.fetch).toHaveBeenCalledTimes(1);
    deps.now = () => NOW + TTL_MS + 1;
    deps.fetch.mockRejectedValueOnce(new Error('caído'));
    const res = await get('/api/rss?f=beincrypto-es');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { items: { title: string }[] }).items[0].title).toBe('Titular');
  });
});
