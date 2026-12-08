import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeEntities, extractRss } from './rss';
import { FEEDS } from '../src/data/news/feeds';
import { decodeXml, handle, MAX_BYTES, readCapped, resetMemo, TTL_MS, type Deps } from './proxy';

const rss = (items: string, decl = '<?xml version="1.0" encoding="UTF-8"?>') => `${decl}<rss version="2.0"><channel><title>X</title>${items}</channel></rss>`;
const item = (title: string, link = 'https://www.expansion.com/mercados/a.html', extra = '') =>
  `<item><title>${title}</title><link>${link}</link><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate>${extra}<description><![CDATA[<p>Texto que no se copia</p><img src="x">]]></description></item>`;

const EXP = { linkHosts: ['expansion.com'] };

describe('extractRss', () => {
  it('solo titular, enlace, fecha y temas (nunca la entradilla)', () => {
    const [n] = extractRss(rss(item('<![CDATA[El Ibex sube]]>', undefined, '<category><![CDATA[Bolsa]]></category><category>Ibex 35</category>')), EXP);
    expect(n).toEqual({ title: 'El Ibex sube', url: 'https://www.expansion.com/mercados/a.html', publishedAt: Date.UTC(2026, 11, 7, 10), tags: ['Bolsa', 'Ibex 35'] });
    expect(JSON.stringify(n)).not.toContain('Texto que no se copia');
  });

  it('entidades y etiquetas del titular se quedan como texto plano', () => {
    expect(decodeEntities('Caf&eacute; &amp; t&#233; &#x2019; &lt;b&gt; &raro;')).toBe('Café & té ’ <b> &raro;');
    // Las etiquetas reales se quitan; los < y > escritos como entidad son texto (React los pinta como texto).
    const [n] = extractRss(rss(item('Bitcoin &#8220;rompe&#8221; <b>ya</b> &lt;script&gt;')), EXP);
    expect(n.title).toBe('Bitcoin “rompe” ya <script>');
  });

  it('no se come el texto entre < y > (comparaciones en titulares)', () => {
    const [n] = extractRss(rss(item('El Ibex &lt; 10.000 y el S&amp;P &gt; 6.000')), EXP);
    expect(n.title).toBe('El Ibex < 10.000 y el S&P > 6.000');
    const [c] = extractRss(rss(item('<![CDATA[<p>Oro &gt; 4.000 $</p>]]>')), EXP);
    expect(c.title).toBe('Oro > 4.000 $');
  });

  it('entidades escapadas dos veces, solo letras y signos', () => {
    const [n] = extractRss(rss(item('El Bit&amp;oacute;n sube un 5&amp;nbsp;&amp;euro; &amp;lt;b&amp;gt;')), EXP);
    expect(n.title).toBe('El Bitón sube un 5 € &lt;b&gt;');
  });

  it('solo enlaces a los dominios del medio; guid solo si es enlace permanente', () => {
    const fuera = item('fuera', 'https://evil.example/x') + item('sub', 'https://www.expansion.com.evil.example/x');
    expect(extractRss(rss(fuera + item('ok')), EXP).map((n) => n.title)).toEqual(['ok']);
    const g = '<item><title>g</title><guid isPermaLink="false">https://www.expansion.com/g</guid><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate></item>';
    expect(extractRss(rss(g), EXP)).toEqual([]);
  });

  it('fuera opinión, de pago, patrocinado y las secciones que no son noticias; enlaces sin utm', () => {
    const tag = (t: string) => `<category>${t}</category>`;
    const xml = rss(
      item('col', 'https://www.expansion.com/opinion/a.html') +
        item('pod', 'https://www.expansion.com/podcasts/a.html') +
        item('reg', undefined, tag('Solo para usuarios registrados')) +
        item('op', undefined, tag('Opinión')) +
        item('ok', 'https://www.expansion.com/mercados/b.html?utm_source=rss&id=7#arriba'),
    );
    const out = extractRss(xml, { linkHosts: ['expansion.com'], skipSections: ['podcasts'] });
    expect(out.map((n) => n.title)).toEqual(['ok']);
    expect(out[0].url).toBe('https://www.expansion.com/mercados/b.html?id=7');
  });

  it('entiende fechas con CET y CEST', () => {
    const it2 = (d: string) => `<item><title>t</title><link>https://www.expansion.com/a</link><pubDate>${d}</pubDate></item>`;
    expect(extractRss(rss(it2('Mon, 07 Dec 2026 11:00:00 CET')), EXP)[0].publishedAt).toBe(Date.UTC(2026, 11, 7, 10));
    expect(extractRss(rss(it2('Mon, 07 Sep 2026 12:00:00 CEST')), EXP)[0].publishedAt).toBe(Date.UTC(2026, 8, 7, 10));
  });

  it('descarta enlaces que no son https, sin fecha o sin titular', () => {
    const items = item('ok') + item('http', 'http://www.expansion.com/a') + item('js', 'javascript:alert(1)') + item('');
    const bad = '<item><title>sin fecha</title><link>https://www.expansion.com/b</link></item>';
    expect(extractRss(rss(items + bad), EXP).map((n) => n.title)).toEqual(['ok']);
  });

  it('usa guid si no hay link, y como mucho 30 titulares', () => {
    const g = '<item><title>g</title><guid isPermaLink="true">https://www.20minutos.es/g</guid><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate></item>';
    expect(extractRss(rss(g), { linkHosts: ['20minutos.es'] })[0].url).toBe('https://www.20minutos.es/g');
    expect(extractRss(rss(item('x').repeat(80)), EXP)).toHaveLength(30);
  });

  it('decodeXml respeta la codificación declarada', () => {
    const latin = new Uint8Array([...new TextEncoder().encode('<?xml version="1.0" encoding="ISO-8859-1"?><t>'), 0xe9, ...new TextEncoder().encode('</t>')]);
    expect(decodeXml(latin, 'application/xml')).toContain('<t>é</t>');
    expect(decodeXml(new TextEncoder().encode('<t>é</t>'), 'text/xml; charset=utf-8')).toBe('<t>é</t>');
    expect(decodeXml(new Uint8Array([0x3c, 0x74, 0x3e, 0xe9]), 'text/xml; charset="ISO-8859-1"')).toBe('<t>é');
  });
});

describe('/api/rss', () => {
  const NOW = Date.UTC(2026, 11, 8, 12);
  /** Titular con enlace al dominio del medio que se pide. */
  const feedItem = (url: string, title = 'Titular') => item(title, `https://www.${FEEDS.find((f) => f.url === url)?.linkHosts[0] ?? 'x.example'}/a`);
  const ok = (body: string, type = 'application/rss+xml; charset=utf-8') => new Response(body, { status: 200, headers: { 'Content-Type': type } });
  let deps: Deps & { fetch: ReturnType<typeof vi.fn> };
  const get = (path: string, headers: Record<string, string> = {}) => handle(new Request(`https://app.example.workers.dev${path}`, { headers }), deps);

  beforeEach(() => {
    resetMemo();
    deps = { fetch: vi.fn(async (u: string) => ok(rss(feedItem(u)))), now: () => NOW };
  });

  it('devuelve JSON (no el XML) con cabeceras que impiden ejecutarlo', async () => {
    const res = await get('/api/rss?f=expansion-mercados', { 'Sec-Fetch-Site': 'same-origin' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'none'; sandbox");
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(res.headers.get('Cache-Control')).toBe('private, max-age=600');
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

  it('/api/entrar devuelve a la app y /api/ping responde sin pedir nada fuera', async () => {
    const entrar = await get('/api/entrar');
    expect(entrar.status).toBe(302);
    expect(entrar.headers.get('Location')).toBe('/');
    expect((await get('/api/ping')).status).toBe(204);
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it('otras webs no pueden usarlo (Sec-Fetch-Site); abrirlo a mano sí', async () => {
    expect((await get('/api/rss?f=lavanguardia-economia', { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await get('/api/rss?f=lavanguardia-economia', { 'Sec-Fetch-Site': 'same-site' })).status).toBe(403);
    expect((await get('/api/rss?f=lavanguardia-economia', { 'Sec-Fetch-Site': 'none' })).status).toBe(200);
  });

  it('redirecciones: solo dentro de los dominios del medio', async () => {
    deps.fetch.mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: 'https://169.254.169.254/latest' } }));
    expect((await get('/api/rss?f=20minutos-economia')).status).toBe(502);
    resetMemo();
    deps.fetch
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: '/rss/economia' } }))
      .mockResolvedValueOnce(ok(rss(item('Tras redirigir', 'https://www.20minutos.es/a'))));
    const res = await get('/api/rss?f=20minutos-economia');
    expect(res.status).toBe(200);
    expect(deps.fetch.mock.calls.at(-1)?.[0]).toBe('https://www.20minutos.es/rss/economia');
  });

  it('no acepta lo que no es un RSS ni lo que pasa del tope', async () => {
    deps.fetch.mockResolvedValueOnce(ok('<html>acceso</html>', 'text/html'));
    expect((await get('/api/rss?f=20minutos-economia')).status).toBe(502);
    await expect(readCapped(new Response(new Uint8Array(MAX_BYTES + 1)))).rejects.toThrow();
  });

  it('guarda 10 min en memoria; si el medio falla después, da la copia anterior', async () => {
    await get('/api/rss?f=expansion-mercados');
    await get('/api/rss?f=expansion-mercados');
    expect(deps.fetch).toHaveBeenCalledTimes(1);
    deps.now = () => NOW + TTL_MS + 1;
    deps.fetch.mockRejectedValueOnce(new Error('caído'));
    const res = await get('/api/rss?f=expansion-mercados');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { items: { title: string }[] }).items[0].title).toBe('Titular');
    // Con el medio caído no se le vuelve a pedir en cada visita: espera un minuto.
    await get('/api/rss?f=expansion-mercados');
    expect(deps.fetch).toHaveBeenCalledTimes(2);
    deps.now = () => NOW + TTL_MS + 61_000;
    await get('/api/rss?f=expansion-mercados');
    expect(deps.fetch).toHaveBeenCalledTimes(3);
  });

  it('la copia vieja no se sirve pasadas 24 h', async () => {
    await get('/api/rss?f=20minutos-economia');
    deps.now = () => NOW + 25 * 3_600_000;
    deps.fetch.mockRejectedValueOnce(new Error('caído'));
    expect((await get('/api/rss?f=20minutos-economia')).status).toBe(502);
  });
});
