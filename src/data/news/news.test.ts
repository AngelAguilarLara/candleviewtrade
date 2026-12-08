// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { diversify, mergeNews, normTitle, parseFinnhubNews, parseRss, safeUrl, validStored, type NewsItem } from './parse';
import { mentions, topicFor } from './relevance';
import { timeAgo } from '../../features/news/NewsSection';

const rss = (items: string) => `<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel>${items}</channel></rss>`;
const item = (title: string, link: string, cats: string[] = ['Empresas'], date = 'Fri, 04 Dec 2026 16:31:53 GMT') =>
  `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate>${cats
    .map((c) => `<category><![CDATA[${c}]]></category>`)
    .join('')}<description><![CDATA[<p>Entradilla que no se guarda</p>]]></description></item>`;

const n = (title: string, tags: string[] = []): NewsItem => ({ id: title, title, source: 'Cinco Días', url: 'https://elpais.com/x', publishedAt: 0, tags, lang: 'es' });

describe('parseRss', () => {
  it('lee titular, enlace, hora y temas; sin entradilla', () => {
    const r = parseRss(rss(item('Nvidia se desploma en Bolsa', 'https://elpais.com/economia/2026-12-04/nvidia.html', ['Empresas', 'Nvidia'])), 'Cinco Días');
    expect(r).toEqual([
      { id: 'https://elpais.com/economia/2026-12-04/nvidia.html', title: 'Nvidia se desploma en Bolsa', source: 'Cinco Días', url: 'https://elpais.com/economia/2026-12-04/nvidia.html', publishedAt: Date.parse('Fri, 04 Dec 2026 16:31:53 GMT'), tags: ['Empresas', 'Nvidia'], lang: 'es' },
    ]);
  });

  it('descarta opinión, patrocinados y otras secciones, enlaces que no son https ni de elpais.com, y fechas rotas', () => {
    const r = parseRss(
      rss(
        item('Vox y la migración', 'https://cincodias.elpais.com/opinion/2026-12-04/vox.html', ['Opinión']) +
          item('Malo', 'javascript:alert(1)') +
          item('Otro sitio', 'https://ejemplo.com/a') +
          item('Sin fecha', 'https://elpais.com/b', ['Empresas'], 'no es una fecha') +
          item('Carteras Master, invierte con expertos', 'https://cincodias.elpais.com/extras/2026-12-04/carteras.html', ['CaixaBank AM']) +
          item('La sonda Hera capta un eclipse', 'https://cincodias.elpais.com/smartlife/2026-12-04/hera.html', ['Ciencia']) +
          item('Bueno', 'https://cincodias.elpais.com/mercados-financieros/a.html'),
      ),
      'Cinco Días',
    );
    expect(r.map((x) => x.title)).toEqual(['Bueno']);
  });

  it('el HTML del titular se queda como texto (nunca se interpreta)', () => {
    const r = parseRss(rss(item('<img src=x onerror=alert(1)> Titular', 'https://elpais.com/economia/c')), 'El País');
    expect(r[0].title).toBe('<img src=x onerror=alert(1)> Titular');
  });

  it('XML roto o una página que no es RSS: error (no se pisa la copia guardada)', () => {
    expect(() => parseRss('<rss><channel><item>', 'X')).toThrow();
    expect(() => parseRss('<html><body>Inicia sesión en la wifi</body></html>', 'X')).toThrow();
  });
});

describe('parseFinnhubNews', () => {
  it('titular, medio, hora (s → ms) y solo https', () => {
    const r = parseFinnhubNews([
      { headline: 'Apple beats estimates', source: 'Reuters', url: 'https://www.reuters.com/a', datetime: 1796400000, related: 'AAPL' },
      { headline: 'Bad', source: 'X', url: 'http://insecure.com', datetime: 1796400000 },
      { headline: '', url: 'https://a.com', datetime: 1 },
    ]);
    expect(r).toEqual([{ id: 'https://www.reuters.com/a', title: 'Apple beats estimates', source: 'Reuters', url: 'https://www.reuters.com/a', publishedAt: 1796400000000, tags: [], lang: 'en' }]);
    expect(() => parseFinnhubNews({ error: 'x' })).toThrow();
    expect(parseFinnhubNews([])).toEqual([]);
  });
});

describe('safeUrl / mergeNews / validStored', () => {
  it('safeUrl', () => {
    expect(safeUrl('https://elpais.com/a', ['elpais.com'])).toBe('https://elpais.com/a');
    expect(safeUrl('https://cincodias.elpais.com/a', ['elpais.com'])).toBe('https://cincodias.elpais.com/a');
    expect(safeUrl('https://elpais.com.evil.com/a', ['elpais.com'])).toBeNull();
    expect(safeUrl('data:text/html,hola')).toBeNull();
  });

  it('quita la misma noticia en dos medios (mismo titular) y ordena de nueva a vieja', () => {
    const a = { ...n('Marc Murtra defiende que Telefónica «trabaja con los gobiernos»'), id: 'a', url: 'https://elpais.com/a', publishedAt: 1 };
    const b = { ...n('Marc Murtra defiende que Telefonica "trabaja con los gobiernos"'), id: 'b', url: 'https://elpais.com/b', publishedAt: 2 };
    const c = { ...n('Otra'), id: 'c', url: 'https://elpais.com/c', publishedAt: 3 };
    expect(mergeNews([a, c], [b]).map((x) => x.id)).toEqual(['c', 'a']);
    expect(normTitle('¡Ética, ÉXITO!')).toBe('etica exito');
  });

  it('validStored descarta lo que no tiene forma de titular', () => {
    expect(validStored([n('ok'), { title: 1 }, { ...n('mal'), url: 'javascript:x' }, null]).map((x) => x.title)).toEqual(['ok']);
    expect(validStored('nada')).toEqual([]);
  });

  it('validStored rehace el id con el enlace y respeta los dominios', () => {
    const [x] = validStored([{ ...n('sin id'), id: undefined, tags: ['ok', 3] }]);
    expect(x.id).toBe('https://elpais.com/x');
    expect(x.tags).toEqual(['ok']);
    expect(validStored([{ ...n('fuera'), url: 'https://otro.com/x' }], ['elpais.com'])).toEqual([]);
  });
});

describe('relevancia (titulares reales de Cinco Días y El País, 4-dic-2026)', () => {
  const T = (ex: string, sym: string) => topicFor(ex, sym)!;

  it('acciones: el nombre de la empresa, en el titular o en los temas', () => {
    expect(mentions(n('Nvidia se desploma en Bolsa ante el posible retraso de su informe trimestral a la SEC'), T('US', 'NVDA'))).toBe(true);
    expect(mentions(n('La caída de las tecnológicas estropea la semana de Wall Street', ['Mercados financieros', 'Apple']), T('US', 'AAPL'))).toBe(true);
    expect(mentions(n('La caída de las tecnológicas estropea la semana de Wall Street'), T('US', 'AAPL'))).toBe(false);
    expect(topicFor('US', 'ZZZZ')).toBeNull();
  });

  it('"meta" como palabra corriente no es Meta', () => {
    expect(mentions(n('El Gobierno fija la meta de déficit para 2027'), T('US', 'META'))).toBe(false);
    expect(mentions(n('Zuckerberg presenta nuevas gafas'), T('US', 'META'))).toBe(true);
  });

  it('cripto: la moneda concreta, o "criptomonedas" en general para las demás', () => {
    expect(mentions(n('El bitcoin cae por debajo de los 50.000 dólares'), T('BINANCE', 'BTCUSDT'))).toBe(true);
    expect(T('BINANCE', 'PEPEUSDT').label).toBe('Habla de criptomonedas');
    expect(mentions(n('Criptoactivos, blanqueo, fusiones y colchones anticrisis, los deberes del nuevo Gobierno'), T('BINANCE', 'PEPEUSDT'))).toBe(true);
    expect(mentions(n('Las comisiones bajan', ['Criptomonedas']), T('BINANCE', 'PEPEUSDT'))).toBe(true);
    // "ether" como palabra entera, no dentro de otra.
    expect(mentions(n('La etherna discusión'), T('BINANCE', 'ETHUSDT'))).toBe(false);
  });

  it('divisas: "millones de euros" no cuenta; el euro, el BCE o la Fed sí', () => {
    const eurusd = T('FX', 'EUR/USD');
    expect(eurusd.label).toBe('Habla del euro o del dólar');
    expect(T('FX', 'GBP/USD').label).toBe('Habla de la libra o del dólar');
    expect(mentions(n('Abertis analiza una compra de 900 millones de euros'), eurusd)).toBe(false);
    expect(mentions(n('Los turistas estadounidenses gastan 300 millones de dólares'), eurusd)).toBe(false);
    expect(mentions(n('El euro sube frente al dólar tras el BCE'), eurusd)).toBe(true);
    expect(mentions(n('Powell avisa de más subidas de tipos'), eurusd)).toBe(true);
    expect(mentions(n('El yendo y viniendo de la Bolsa'), T('FX', 'USD/JPY'))).toBe(false);
  });

  it('etiquetas: igualdad exacta, con alias reales; las que salen en todas las crónicas no cuentan', () => {
    expect(mentions(n('Las tecnológicas tiran de Wall Street', ['Nvidia Corporation']), T('US', 'NVDA'))).toBe(true);
    expect(mentions(n('Nuevas tarifas de streaming', ['Apple Music']), T('US', 'AAPL'))).toBe(false);
    expect(mentions(n('Las comisiones bajan', ['Bitcoin', 'Mercados financieros']), T('BINANCE', 'BTCUSDT'))).toBe(true);
    // Una etiqueta de índice no hace que la crónica trate del S&P 500 (para SPY cuenta el titular).
    expect(mentions(n('Naturgy sube tras la opa', ['S&P 500', 'Wall Street']), T('US', 'SPY'))).toBe(false);
    expect(mentions(n('Wall Street cierra la semana en máximos'), T('US', 'SPY'))).toBe(true);
    expect(mentions(n('El S&P 500 marca un récord'), T('US', 'SPY'))).toBe(true);
    expect(mentions(n('Berkshire Hathaway vende parte de su cartera', ['Warren Buffett']), T('US', 'BRK.B'))).toBe(true);
  });

  it('falsos positivos de palabras corrientes', () => {
    // Visa, Target o Block no están en el diccionario: mejor nada que marcar mal.
    expect(topicFor('US', 'V')).toBeNull();
    expect(topicFor('US', 'TGT')).toBeNull();
    expect(topicFor('US', 'XYZ')).toBeNull();
    // "oro" y "euro" a secas.
    expect(mentions(n('Bodas de oro para la empresa familiar'), T('US', 'GLD'))).toBe(false);
    expect(mentions(n('El precio del oro marca otro récord'), T('US', 'GLD'))).toBe(true);
    expect(mentions(n('La factura sube 30 euros al mes'), T('FX', 'EUR/USD'))).toBe(false);
    expect(mentions(n('Los países de la OPEP recortan la producción'), T('US', 'USO'))).toBe(true);
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-12-04T20:00:00Z');
  it.each([
    [now - 20_000, 'ahora'],
    [now - 5 * 60_000, 'hace 5 min'],
    [now - 2 * 3600_000, 'hace 2 h'],
    [now - 26 * 3600_000, 'ayer'],
    [now - 3 * 86400_000, 'hace 3 días'],
  ])('%s → %s', (t, txt) => expect(timeAgo(t, now).replace(/ /g, ' ')).toBe(txt));
});

describe('mergeNews y diversify (varios medios)', () => {
  const n = (title: string, source: string, h: number, url = `https://elpais.com/${encodeURIComponent(title)}`): NewsItem => ({
    id: url,
    title,
    source,
    url,
    publishedAt: Date.UTC(2026, 11, 8, h),
    tags: [],
    lang: 'es',
  });

  it('quita la misma noticia de agencia con el titular casi igual (en menos de 6 h)', () => {
    const a = n('El Gobierno aprueba la subida del salario mínimo para 2027', 'Cinco Días', 10);
    const b = n('El Gobierno aprueba la subida del salario mínimo en 2027', '20minutos', 11);
    const c = n('El Gobierno aprueba la subida del salario mínimo en 2027', 'La Vanguardia', 20);
    expect(mergeNews([a], [b]).map((x) => x.source)).toEqual(['Cinco Días']);
    // Muy separados en el tiempo: pueden ser dos noticias distintas.
    expect(mergeNews([a], [c])).toHaveLength(2);
  });

  it('no junta titulares que dicen cosas distintas (negación, cifras, alza/baja) ni dos del mismo medio', () => {
    const pair = (x: string, y: string, sx = 'Cinco Días', sy = 'Expansión') => mergeNews([n(x, sx, 10)], [n(y, sy, 10)]).length;
    expect(pair('El BCE sube los tipos de interés en diciembre', 'El BCE no sube los tipos de interés en diciembre')).toBe(2);
    expect(pair('Bitcoin cae por debajo de los 90.000 dólares', 'Bitcoin cae por debajo de los 85.000 dólares')).toBe(2);
    expect(pair('El Ibex 35 abre la sesión al alza pendiente de la Fed', 'El Ibex 35 abre la sesión a la baja pendiente de la Fed')).toBe(2);
    expect(pair('El Gobierno aprueba la subida del salario mínimo para 2027', 'El Gobierno aprueba la subida del salario mínimo en 2027', 'Cinco Días', 'Cinco Días')).toBe(2);
  });

  it('no junta titulares distintos que comparten algunas palabras', () => {
    const a = n('El Ibex sube un 1% impulsado por la banca', 'Expansión', 10);
    const b = n('El Ibex cae un 1% lastrado por las eléctricas', 'Cinco Días', 10);
    expect(mergeNews([a], [b])).toHaveLength(2);
  });

  it('en los 5 primeros, como mucho 2 de cada medio', () => {
    const items = [1, 2, 3, 4].map((i) => n(`A${i}`, '20minutos', 20 - i)).concat([n('B1', 'Expansión', 10), n('C1', 'Cinco Días', 9)]);
    const out = diversify(items);
    expect(out.slice(0, 5).map((x) => x.title)).toEqual(['A1', 'A2', 'B1', 'C1', 'A3']);
    expect(out).toHaveLength(6);
  });
});
