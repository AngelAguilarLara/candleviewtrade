/**
 * Noticias: tipos y lectura segura de los titulares (RSS en español y Finnhub en inglés).
 * Solo se guarda y se muestra TITULAR, MEDIO, HORA y ENLACE (nunca la entradilla ni el texto: derechos
 * de autor). Todo como texto plano: el XML se lee con `DOMParser` y `textContent`, nunca como HTML.
 */

export interface NewsItem {
  /** Para deduplicar y como clave de React: el enlace. */
  id: string;
  title: string;
  /** Medio: "Cinco Días", o el que diga Finnhub ("Reuters"…). */
  source: string;
  url: string;
  /** Hora de publicación (ms). */
  publishedAt: number;
  /** Temas que pone el propio medio ("Criptomonedas", "Bolsa", "Nike"…), para detectar menciones. */
  tags: string[];
  lang: 'es' | 'en';
}

/**
 * Feeds en español con CORS abierto (comprobado el 6-dic-2026). El orden es la preferencia al deduplicar.
 * Sin El País Economía: repetía el 80 % de la portada de Cinco Días y traía noticias de hasta 10 días.
 */
export const RSS_FEEDS = [
  { id: 'cincodias', source: 'Cinco Días', url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/portada' },
  {
    id: 'cincodias-mercados',
    source: 'Cinco Días',
    url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/section/mercados-financieros/portada',
  },
] as const;

/** Etiquetas que se guardan por titular (las crónicas de bolsa traen unas 17). */
export const MAX_TAGS = 25;

/** Dominios a los que pueden llevar los enlaces de los RSS (Cinco Días enlaza también a elpais.com). */
export const RSS_HOSTS = ['elpais.com'];

/** Enlace válido: solo `https:` y, si se indica, de esos dominios (o subdominios). Si no, null. */
export function safeUrl(raw: string, hosts?: readonly string[]): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  if (hosts && !hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) return null;
  return u.toString();
}

const MAX_TITLE = 220;
const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);

/**
 * Solo secciones de noticias económicas (primer tramo de la ruta del enlace). Fuera: opinión,
 * contenidos patrocinados ("extras"), estilo de vida ("fortunas", "smartlife"), herramientas, ciencia…
 */
const NEWS_SECTIONS = new Set(['economia', 'companias', 'empresas', 'mercados-financieros', 'mercados', 'criptoactivos', 'fondos-y-planes', 'inversion']);

function isMarketNews(tags: readonly string[], url: string): boolean {
  if (tags[0]?.toLowerCase() === 'opinión') return false;
  const section = new URL(url).pathname.split('/')[1] ?? '';
  return NEWS_SECTIONS.has(section);
}

/**
 * RSS → titulares (los inválidos se descartan). Si no es un RSS (página de acceso de una wifi, error del
 * CDN con 200…) lanza un error: así no se pisa la copia buena guardada con una lista vacía.
 */
export function parseRss(xml: string, source: string): NewsItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const items = Array.from(doc.getElementsByTagName('item'));
  if (doc.getElementsByTagName('parsererror').length || !items.length) throw new Error('No es un RSS');
  const out: NewsItem[] = [];
  for (const it of items) {
    const child = (name: string) => it.getElementsByTagName(name)[0]?.textContent;
    const title = clean(child('title'));
    const url = safeUrl(child('link') ?? '', RSS_HOSTS);
    const publishedAt = Date.parse(child('pubDate') ?? '');
    if (!title || !url || !Number.isFinite(publishedAt)) continue;
    const tags = Array.from(it.getElementsByTagName('category'))
      .map((c) => clean(c.textContent))
      .filter(Boolean)
      .slice(0, MAX_TAGS);
    if (!isMarketNews(tags, url)) continue;
    out.push({ id: url, title, source, url, publishedAt, tags, lang: 'es' });
  }
  return out;
}

interface FinnhubNewsRow {
  headline?: unknown;
  source?: unknown;
  url?: unknown;
  datetime?: unknown;
  related?: unknown;
}

/** `/company-news` de Finnhub → titulares (en inglés). Lista vacía = no hay noticias; otra cosa = error. */
export function parseFinnhubNews(rows: unknown): NewsItem[] {
  if (!Array.isArray(rows)) throw new Error('Respuesta inesperada');
  const out: NewsItem[] = [];
  for (const r of rows as FinnhubNewsRow[]) {
    const title = clean(typeof r.headline === 'string' ? r.headline : '');
    const url = typeof r.url === 'string' ? safeUrl(r.url) : null;
    const t = typeof r.datetime === 'number' ? r.datetime * 1000 : NaN;
    if (!title || !url || !Number.isFinite(t) || t <= 0) continue;
    const source = clean(typeof r.source === 'string' ? r.source : '') || 'Finnhub';
    out.push({ id: url, title, source, url, publishedAt: t, tags: [], lang: 'en' });
  }
  return out;
}

/** Título normalizado (sin tildes, signos ni mayúsculas) para detectar la misma noticia en dos medios. */
export function normTitle(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Une listas: sin repetidos (mismo enlace o mismo título), de la más nueva a la más vieja. */
export function mergeNews(...lists: readonly (readonly NewsItem[])[]): NewsItem[] {
  const seenUrl = new Set<string>();
  const seenTitle = new Set<string>();
  const out: NewsItem[] = [];
  for (const list of lists) {
    for (const n of list) {
      const nt = normTitle(n.title);
      if (seenUrl.has(n.url) || seenTitle.has(nt)) continue;
      seenUrl.add(n.url);
      seenTitle.add(nt);
      out.push(n);
    }
  }
  return out.sort((a, b) => b.publishedAt - a.publishedAt);
}

/**
 * Titulares guardados en la caché: se validan otra vez al leerlos (pudo cambiar el formato) y se
 * reconstruyen (id = enlace ya validado). `hosts` limita los dominios, como al leer el RSS.
 */
export function validStored(v: unknown, hosts?: readonly string[]): NewsItem[] {
  if (!Array.isArray(v)) return [];
  const out: NewsItem[] = [];
  for (const n of v as Partial<Record<keyof NewsItem, unknown>>[]) {
    if (!n || typeof n !== 'object') continue;
    const url = typeof n.url === 'string' ? safeUrl(n.url, hosts) : null;
    if (
      !url ||
      typeof n.title !== 'string' ||
      !n.title ||
      typeof n.source !== 'string' ||
      typeof n.publishedAt !== 'number' ||
      !Number.isFinite(n.publishedAt) ||
      (n.lang !== 'es' && n.lang !== 'en')
    )
      continue;
    const tags = Array.isArray(n.tags) ? n.tags.filter((t): t is string => typeof t === 'string').slice(0, MAX_TAGS) : [];
    out.push({ id: url, title: clean(n.title), source: clean(n.source), url, publishedAt: n.publishedAt, tags, lang: n.lang });
  }
  return out;
}
