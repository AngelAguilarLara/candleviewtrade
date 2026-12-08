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

const MAX_ITEMS = 60;
const MAX_TITLE = 220;
const MAX_TAGS = 25;
const MAX_TAG = 80;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Entidades XML/HTML más comunes (con nombre y numéricas). Las desconocidas se dejan tal cual. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

/** Texto de un elemento: CDATA literal, el resto con entidades decodificadas y sin etiquetas. */
function plain(raw: string, max: number): string {
  let out = '';
  let i = 0;
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    out += decodeEntities(raw.slice(i, m.index)) + m[1];
    i = m.index + m[0].length;
  }
  out += decodeEntities(raw.slice(i));
  return out
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function first(block: string, name: string): string | null {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block);
  return m ? m[1] : null;
}

function all(block: string, name: string): string[] {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'gi');
  const out: string[] = [];
  for (let m = re.exec(block); m; m = re.exec(block)) out.push(m[1]);
  return out;
}

function httpsUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** RSS 2.0 → titulares. Los que no tienen titular, enlace https o fecha válida se descartan. */
export function extractRss(xml: string): ProxyItem[] {
  const out: ProxyItem[] = [];
  const re = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  for (let m = re.exec(xml); m && out.length < MAX_ITEMS; m = re.exec(xml)) {
    const block = m[1];
    const title = plain(first(block, 'title') ?? '', MAX_TITLE);
    const link = plain(first(block, 'link') ?? '', 2000) || plain(first(block, 'guid') ?? '', 2000);
    const url = httpsUrl(link);
    const publishedAt = Date.parse(plain(first(block, 'pubDate') ?? first(block, 'dc:date') ?? '', 100));
    if (!title || !url || !Number.isFinite(publishedAt)) continue;
    const tags = all(block, 'category')
      .map((c) => plain(c, MAX_TAG))
      .filter(Boolean)
      .slice(0, MAX_TAGS);
    out.push({ title, url, publishedAt, tags });
  }
  return out;
}
