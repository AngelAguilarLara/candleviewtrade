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
 */
export interface Feed {
  id: string;
  source: string;
  url: string;
  direct?: true;
  feedHosts: readonly string[];
  linkHosts: readonly string[];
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
  // Solo con el intermediario (comprobado el 4-dic-2026: responden 200, sin CORS).
  {
    id: 'expansion-mercados',
    source: 'Expansión',
    url: 'https://e00-expansion.uecdn.es/rss/mercados.xml',
    feedHosts: ['e00-expansion.uecdn.es'],
    linkHosts: ['expansion.com'],
  },
  {
    id: 'lavanguardia-economia',
    source: 'La Vanguardia',
    url: 'https://www.lavanguardia.com/rss/economia.xml',
    feedHosts: ['www.lavanguardia.com'],
    linkHosts: ['lavanguardia.com'],
  },
  {
    id: '20minutos-economia',
    source: '20minutos',
    url: 'https://www.20minutos.es/rss/economia/',
    feedHosts: ['www.20minutos.es'],
    linkHosts: ['20minutos.es'],
  },
  {
    id: 'eldiario-economia',
    source: 'elDiario.es',
    url: 'https://www.eldiario.es/rss/economia/',
    feedHosts: ['www.eldiario.es'],
    linkHosts: ['eldiario.es'],
  },
  {
    id: 'criptonoticias',
    source: 'CriptoNoticias',
    url: 'https://www.criptonoticias.com/feed/',
    feedHosts: ['www.criptonoticias.com'],
    linkHosts: ['criptonoticias.com'],
  },
  {
    id: 'diariobitcoin',
    source: 'DiarioBitcoin',
    url: 'https://www.diariobitcoin.com/feed/',
    feedHosts: ['www.diariobitcoin.com'],
    linkHosts: ['diariobitcoin.com'],
  },
  {
    id: 'beincrypto-es',
    source: 'BeInCrypto',
    url: 'https://es.beincrypto.com/feed/',
    feedHosts: ['es.beincrypto.com'],
    linkHosts: ['beincrypto.com'],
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
