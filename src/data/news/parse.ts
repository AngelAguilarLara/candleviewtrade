import { FEEDS, skipItem, type Feed } from './feeds';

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
 * Medios que la app lee directamente (CORS abierto, comprobado el 6-dic-2026); la lista completa está en
 * `feeds.ts`. El orden es la preferencia al deduplicar. Sin El País Economía: repetía el 80 % de la
 * portada de Cinco Días y traía noticias de hasta 10 días.
 */
export const RSS_FEEDS = FEEDS.filter((f): f is Extract<(typeof FEEDS)[number], { direct: true }> => 'direct' in f && f.direct);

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

/** Palabras de un título (todas: también "no", "a" o los números) para comparar titulares casi iguales. */
function words(title: string): Set<string> {
  return new Set(normTitle(title).split(' ').filter(Boolean));
}

const NEGATIONS = ['no', 'sin', 'ni', 'nunca'];
const numbers = (w: Set<string>) => [...w].filter((x) => /\d/.test(x)).sort().join(' ');

/**
 * Casi el mismo titular (la misma noticia de agencia en dos medios): comparten al menos el 80 % de todas
 * sus palabras, con los mismos números y las mismas negaciones. "El BCE sube los tipos" y "El BCE no sube
 * los tipos", o "90.000" y "85.000", son noticias distintas.
 */
function nearSame(a: Set<string>, b: Set<string>): boolean {
  if (a.size < 5 || b.size < 5) return false;
  if (numbers(a) !== numbers(b)) return false;
  if (NEGATIONS.some((n) => a.has(n) !== b.has(n))) return false;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared) >= 0.8;
}

/** Ventana para buscar titulares casi iguales (la misma noticia sale en varios medios en pocas horas). */
const NEAR_MS = 6 * 3600_000;

/**
 * Une listas: sin repetidos (mismo enlace, mismo título o casi el mismo en menos de 6 h), de la más nueva a
 * la más vieja. Si se repite, se queda la de la lista que va antes (el orden de los medios es la preferencia).
 */
export function mergeNews(...lists: readonly (readonly NewsItem[])[]): NewsItem[] {
  const seenUrl = new Set<string>();
  const seenTitle = new Set<string>();
  const kept: { n: NewsItem; w: Set<string> }[] = [];
  for (const list of lists) {
    for (const n of list) {
      const nt = normTitle(n.title);
      if (seenUrl.has(n.url) || seenTitle.has(nt)) continue;
      const w = words(n.title);
      // Solo entre medios distintos: dos titulares del mismo medio son dos noticias (una puede ser la actualización).
      if (kept.some((k) => k.n.source !== n.source && Math.abs(k.n.publishedAt - n.publishedAt) <= NEAR_MS && nearSame(k.w, w))) continue;
      seenUrl.add(n.url);
      seenTitle.add(nt);
      kept.push({ n, w });
    }
  }
  return kept.map((k) => k.n).sort((a, b) => b.publishedAt - a.publishedAt);
}

/**
 * Los primeros `first` titulares, de los más nuevos, con como mucho `perSource` de cada medio; detrás, el
 * resto en orden. Así un medio que publica mucho no llena él solo lo primero que se ve.
 */
export function diversify(items: readonly NewsItem[], first = 5, perSource = 2): NewsItem[] {
  const head: NewsItem[] = [];
  const tail: NewsItem[] = [];
  const count = new Map<string, number>();
  for (const n of items) {
    const c = count.get(n.source) ?? 0;
    if (head.length < first && c < perSource) {
      head.push(n);
      count.set(n.source, c + 1);
    } else tail.push(n);
  }
  return [...head, ...tail];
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
    const tags = Array.isArray(n.tags)
      ? n.tags
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.slice(0, 80))
          .slice(0, MAX_TAGS)
      : [];
    out.push({ id: url, title: clean(n.title), source: clean(n.source), url, publishedAt: n.publishedAt, tags, lang: n.lang });
  }
  return out;
}

/** Titulares que se aceptan por medio desde el intermediario (manda 30 como mucho). */
const MAX_PROXY_ITEMS = 40;

/**
 * Respuesta del intermediario (`/api/rss`) → titulares. No se fía de nada: el medio y el idioma salen de
 * `feeds.ts` (nunca de la respuesta), los enlaces solo a los dominios del medio, y se vuelve a quitar la
 * opinión y lo de pago. Si no es la respuesta de ese medio, lanza un error.
 */
export function fromProxy(body: unknown, feed: Feed): NewsItem[] {
  const b = body as { feed?: unknown; items?: unknown } | null;
  if (!b || typeof b !== 'object' || b.feed !== feed.id || !Array.isArray(b.items)) throw new Error('Respuesta inesperada');
  const rows = b.items.slice(0, MAX_PROXY_ITEMS).map((r) => (r && typeof r === 'object' ? { ...r, source: feed.source, lang: 'es' } : r));
  return validStored(rows, feed.linkHosts).filter((n) => !skipItem(feed, n.url, n.tags));
}
