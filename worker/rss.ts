/**
 * Lectura de un RSS en el Worker (no hay DOMParser): se sacan SOLO titular, enlace, fecha y temas.
 * Nunca la entradilla, el texto ni las imágenes (derechos de autor). El resultado va en JSON: el XML
 * de un tercero no se sirve nunca desde el origen de la app.
 */

export interface ProxyItem {
  title: string;
  url: string;
  /** ms desde 1970 (UTC). */
  publishedAt: number;
  tags: string[];
}

/** Por medio: la app enseña 5–15 titulares en total, no hace falta más. */
const MAX_ITEMS = 30;
const MAX_TITLE = 220;
const MAX_TAGS = 25;
const MAX_TAG = 80;

import { cleanLink, hostAllowed, skipItem, type Feed } from '../src/data/news/feeds';

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** Entidades HTML que algunos medios meten escapadas dos veces (`&amp;eacute;`). Sin `<`, `>` ni `&`. */
const HTML_TEXT: Record<string, string> = {
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', uuml: 'ü', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Uuml: 'Ü', Ntilde: 'Ñ',
  euro: '€', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  hellip: '…', ndash: '–', mdash: '—', iexcl: '¡', iquest: '¿', ordm: 'º', ordf: 'ª', deg: '°',
  quot: '"', apos: "'", nbsp: ' ',
};

/** Entidades XML/HTML más comunes (con nombre y numéricas). Las desconocidas se dejan tal cual. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return NAMED[e.toLowerCase()] ?? HTML_TEXT[e] ?? m;
  });
}

/** Segunda pasada para texto escapado dos veces: solo letras y signos, nunca `<`, `>` ni `&`. */
function decodeTextEntities(s: string): string {
  return s.replace(/&(#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = parseInt(e.slice(1), 10);
      return n >= 0xa0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return HTML_TEXT[e] ?? m;
  });
}

const stripTags = (s: string) => s.replace(/<[^>]*>/g, ' ');

/**
 * Texto de un elemento. Primero se quitan las etiquetas reales y después se decodifican las entidades,
 * así un `&lt;` del titular ("Ibex &lt; 10.000") queda como texto y no se toma por etiqueta. El
 * resultado es texto plano: el cliente lo pinta como texto (React), nunca como HTML.
 */
function plain(raw: string, max: number): string {
  let out = '';
  let i = 0;
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    out += decodeEntities(stripTags(raw.slice(i, m.index))) + decodeEntities(stripTags(m[1]));
    i = m.index + m[0].length;
  }
  out += decodeEntities(stripTags(raw.slice(i)));
  return decodeTextEntities(out)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function firstMatch(block: string, name: string): RegExpExecArray | null {
  return new RegExp(`<${name}(\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block);
}

function first(block: string, name: string): string | null {
  return firstMatch(block, name)?.[2] ?? null;
}

/** El guid solo vale como enlace si no dice `isPermaLink="false"`. */
function guidLink(block: string): string {
  const m = firstMatch(block, 'guid');
  if (!m || /isPermaLink\s*=\s*["']false["']/i.test(m[1] ?? '')) return '';
  return plain(m[2], 2000);
}

/** Zonas horarias con nombre que `Date.parse` no entiende (salen en medios españoles). */
const TZ: Record<string, string> = { CET: '+0100', CEST: '+0200', WET: '+0000', WEST: '+0100' };
function parseDate(s: string): number {
  return Date.parse(s.replace(/\b(CEST|CET|WEST|WET)\b/, (z) => TZ[z]));
}

function all(block: string, name: string): string[] {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'gi');
  const out: string[] = [];
  for (let m = re.exec(block); m; m = re.exec(block)) out.push(m[1]);
  return out;
}

function httpsUrl(raw: string, linkHosts: readonly string[]): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && hostAllowed(u.hostname, linkHosts) ? cleanLink(u.toString()) : null;
  } catch {
    return null;
  }
}

/**
 * RSS 2.0 → titulares. Se descartan los que no tienen titular, fecha válida o un enlace https a uno
 * de los dominios del medio (`linkHosts`): un feed manipulado no puede mandar a otra web. También la
 * opinión, lo de pago o patrocinado y las secciones que no son noticias (`skipItem`).
 */
export function extractRss(xml: string, feed: Pick<Feed, 'linkHosts' | 'skipSections'>): ProxyItem[] {
  const out: ProxyItem[] = [];
  const re = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  for (let m = re.exec(xml); m && out.length < MAX_ITEMS; m = re.exec(xml)) {
    const block = m[1];
    const title = plain(first(block, 'title') ?? '', MAX_TITLE);
    const link = plain(first(block, 'link') ?? '', 2000) || guidLink(block);
    const url = httpsUrl(link, feed.linkHosts);
    const publishedAt = parseDate(plain(first(block, 'pubDate') ?? first(block, 'dc:date') ?? '', 100));
    if (!title || !url || !Number.isFinite(publishedAt)) continue;
    const tags = all(block, 'category')
      .map((c) => plain(c, MAX_TAG))
      .filter(Boolean)
      .slice(0, MAX_TAGS);
    if (skipItem(feed, url, tags)) continue;
    out.push({ title, url, publishedAt, tags });
  }
  return out;
}
