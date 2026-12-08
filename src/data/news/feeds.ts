/**
 * Medios de noticias (RSS). Lista ÚNICA, compartida por la app y por el intermediario de Cloudflare
 * (`worker/index.ts`), para que no se desincronicen. Sin DOM ni dependencias: se compila también
 * para el Worker.
 *
 * - `direct: true`: el medio deja leer su RSS desde el navegador (CORS abierto) y la app lo pide
 *   directamente.
 * - El resto solo se puede leer a través del intermediario (`/api/rss?f=<id>`), que devuelve
 *   únicamente titular, enlace, fecha y temas (nunca el texto de la noticia).
 * - `feedHosts`: dominios desde los que se puede servir el RSS (también tras una redirección).
 * - `linkHosts`: dominios a los que pueden llevar los enlaces de sus titulares.
 * - `skipSections`: primer tramo de la ruta del enlace que no se enseña (opinión, podcasts…).
 */
export interface Feed {
  id: string;
  source: string;
  url: string;
  direct?: true;
  feedHosts: readonly string[];
  linkHosts: readonly string[];
  skipSections?: readonly string[];
}

export const FEEDS = [
  {
    id: 'cincodias',
    source: 'Cinco Días',
    url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/portada',
    direct: true,
    feedHosts: ['feeds.elpais.com'],
    linkHosts: ['elpais.com'],
  },
  {
    id: 'cincodias-mercados',
    source: 'Cinco Días',
    url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/section/mercados-financieros/portada',
    direct: true,
    feedHosts: ['feeds.elpais.com'],
    linkHosts: ['elpais.com'],
  },
  // Solo con el intermediario (comprobado el 4-dic-2026: responden 200, sin CORS). Revisados con titulares
  // reales el 8-dic-2026. Fuera: elDiario.es (titulares de economía muy políticos), CriptoNoticias (7 de cada
  // 10 solo para usuarios registrados), DiarioBitcoin y BeInCrypto (titulares de predicción y "la próxima
  // cripto x100", que suenan a recomendación).
  {
    id: 'expansion-mercados',
    source: 'Expansión',
    url: 'https://e00-expansion.uecdn.es/rss/mercados.xml',
    feedHosts: ['e00-expansion.uecdn.es'],
    linkHosts: ['expansion.com'],
    skipSections: ['opinion', 'podcasts', 'blogs'],
  },
  {
    id: 'lavanguardia-economia',
    source: 'La Vanguardia',
    url: 'https://www.lavanguardia.com/rss/economia.xml',
    feedHosts: ['www.lavanguardia.com'],
    linkHosts: ['lavanguardia.com'],
    skipSections: ['opinion', 'local'],
  },
  {
    id: '20minutos-economia',
    source: '20minutos',
    url: 'https://www.20minutos.es/rss/economia/',
    feedHosts: ['www.20minutos.es'],
    linkHosts: ['20minutos.es'],
    skipSections: ['opiniones', 'blogs'],
  },
] as const satisfies readonly Feed[];

export type FeedId = (typeof FEEDS)[number]['id'];

export function feedById(id: string): Feed | undefined {
  return FEEDS.find((f) => f.id === id);
}

/** ¿Este dominio es `host` o un subdominio suyo? */
export function hostAllowed(hostname: string, hosts: readonly string[]): boolean {
  return hosts.some((h) => hostname === h || hostname.endsWith(`.${h}`));
}

/** Texto normalizado (sin tildes ni mayúsculas) para comparar etiquetas. */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Etiquetas que dejan fuera un titular: opinión, de pago o publicidad. */
const SKIP_TAGS = new Set(['opinion', 'solo para usuarios registrados', 'patrocinado', 'contenido patrocinado', 'publirreportaje']);

/**
 * ¿Se descarta este titular? Opinión, contenido de pago o patrocinado, y las secciones que el medio
 * mezcla en su feed (`skipSections`). Lo usan el intermediario y, otra vez, la app.
 */
export function skipItem(feed: Pick<Feed, 'skipSections'>, url: string, tags: readonly string[]): boolean {
  if (tags.some((t) => SKIP_TAGS.has(norm(t)))) return true;
  let section = '';
  try {
    section = new URL(url).pathname.split('/')[1] ?? '';
  } catch {
    return true;
  }
  if (section === 'opinion') return true;
  return !!feed.skipSections?.includes(section);
}

/** Quita del enlace lo que solo sirve para medir visitas (`utm_*`, `fbclid`…) y el `#`. */
export function cleanLink(raw: string): string {
  const u = new URL(raw);
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|ns_|ref$)/i.test(k)) u.searchParams.delete(k);
  u.hash = '';
  return u.toString();
}
