// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import portada from './fixtures/cincodias-portada.xml?raw';
import mercados from './fixtures/cincodias-mercados.xml?raw';
import { MAX_TAGS, mergeNews, parseRss, RSS_HOSTS, safeUrl } from './parse';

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
});
