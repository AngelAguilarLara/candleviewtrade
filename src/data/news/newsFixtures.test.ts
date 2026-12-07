// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import portada from './fixtures/cincodias-portada.xml?raw';
import mercados from './fixtures/cincodias-mercados.xml?raw';
import { MAX_TAGS, mergeNews, parseRss, RSS_HOSTS, safeUrl } from './parse';
import { IGNORED_TAGS, mentions, topicFor } from './relevance';
import { normTitle } from './parse';

/** Muestras reales recortadas (6-dic-2026): solo titular, enlace, fecha y etiquetas. */
describe('feeds reales de Cinco Días', () => {
  const a = parseRss(portada, 'Cinco Días');
  const b = parseRss(mercados, 'Cinco Días');

  it('se leen y solo dejan noticias económicas con enlaces seguros', () => {
    expect(a.length).toBeGreaterThan(10);
    expect(b.length).toBeGreaterThan(10);
    for (const n of [...a, ...b]) {
      expect(safeUrl(n.url, RSS_HOSTS)).toBe(n.url);
      expect(n.title.length).toBeGreaterThan(5);
      expect(Number.isFinite(n.publishedAt)).toBe(true);
      expect(n.tags.length).toBeLessThanOrEqual(MAX_TAGS);
    }
  });

  it('las crónicas de bolsa conservan más de 12 etiquetas', () => {
    expect(Math.max(...[...a, ...b].map((n) => n.tags.length))).toBeGreaterThan(12);
  });

  it('el feed de mercados aporta titulares que no están en la portada, sin repetidos al juntarlos', () => {
    const merged = mergeNews(a, b);
    expect(merged.length).toBeGreaterThan(a.length);
    expect(new Set(merged.map((n) => n.url)).size).toBe(merged.length);
  });

  it('relevancia: ninguna etiqueta ignorada hace que todo cuente, y los mercados concretos casan poco', () => {
    const all = mergeNews(a, b);
    const share = (ex: string, sym: string) => all.filter((x) => mentions(x, topicFor(ex, sym)!)).length / all.length;
    // Un mercado concreto no puede estar en la mitad de las noticias: eso sería que una etiqueta general casa.
    for (const [ex, sym] of [['US', 'AAPL'], ['US', 'NVDA'], ['US', 'SPY'], ['BINANCE', 'BTCUSDT'], ['FX', 'EUR/USD']]) {
      expect(share(ex, sym)).toBeLessThan(0.3);
    }
    // Las etiquetas ignoradas existen de verdad en los feeds (si dejan de salir, revisar la lista).
    const seen = new Set(all.flatMap((x) => x.tags.map(normTitle)));
    expect([...IGNORED_TAGS].filter((t) => seen.has(t)).length).toBeGreaterThan(5);
  });
});
