/**
 * Intermediario de noticias (`/api/rss?f=<id>`) del Worker de Cloudflare: lógica, con dependencias
 * inyectables para los tests. La entrada del Worker está en `index.ts`.
 *
 * Seguridad (crítica del 2026-12-08):
 *  - Solo los medios de la lista (`feeds.ts`): nunca una URL que mande el cliente.
 *  - Redirecciones a mano y solo dentro de los dominios del medio.
 *  - Como mucho 2 MB y 6 s por medio.
 *  - Responde JSON con titular, enlace, fecha y temas, nunca el XML del medio. Un XML de un tercero
 *    servido desde el origen de la app podría ejecutar código en él y leer las claves guardadas.
 *  - No reenvía cabeceras del cliente ni del medio, no abre CORS y rechaza otras webs (`Sec-Fetch-Site`).
 */
import { feedById, hostAllowed, type Feed } from '../src/data/news/feeds';
import { extractRss, type ProxyItem } from './rss';

export const TTL_MS = 10 * 60_000;
/** Tras un fallo con copia guardada, cuánto esperar antes de volver a pedir al medio. */
const RETRY_MS = 60_000;
/** La copia vieja se sirve como mucho 24 h después de traerla. */
const STALE_MAX_MS = 24 * 60 * 60_000;
/** Los feeds reales pesan 100–500 KB; 1 MB deja margen sin arriesgar los 10 ms de CPU del plan gratis. */
export const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 6_000;
const MAX_REDIRECTS = 3;
const UA = 'CandleViewTrade-RSS/1.0';

export interface ProxyBody {
  feed: string;
  source: string;
  fetchedAt: number;
  items: ProxyItem[];
}

export interface Deps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  now: () => number;
}

/** Respaldo en memoria del isolate (por si la caché de `cf` no funciona en workers.dev). */
/** `at`: cuándo vuelve a contar la copia (para reintentar); `fetchedAt`: cuándo se trajo de verdad. */
const memo = new Map<string, { at: number; fetchedAt: number; body: string }>();

export function resetMemo() {
  memo.clear();
}

function json(body: unknown, status: number, cache: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}

const fail = (status: number, error: string) => json({ error }, status, 'no-store');

/** Lee el cuerpo contando bytes: corta al pasar de `max` (Content-Length puede faltar o mentir). */
export async function readCapped(res: Response, max = MAX_BYTES): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new Error('Demasiado grande');
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

/** Texto con la codificación que declare el medio (cabecera o declaración XML); si no se conoce, UTF-8. */
export function decodeXml(bytes: Uint8Array, contentType: string): string {
  // La declaración XML es ASCII: se lee igual con UTF-8 (en Workers solo hay UTF-8 seguro).
  const head = new TextDecoder().decode(bytes.slice(0, 200));
  const label =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<\?xml[^>]*encoding=["']([\w-]+)["']/i.exec(head)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

async function fetchFeed(feed: Feed, deps: Deps): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    let url = new URL(feed.url);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await deps.fetch(url.toString(), {
        redirect: 'manual',
        signal: ctl.signal,
        headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8' },
        // Caché de Cloudflare hacia el medio (10 min). Se ignora fuera de Cloudflare.
        cf: { cacheTtl: TTL_MS / 1000, cacheEverything: true },
      } as RequestInit);
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('Location');
        await res.body?.cancel();
        if (!loc) throw new Error('Redirección sin destino');
        const next = new URL(loc, url);
        if (next.protocol !== 'https:' || !hostAllowed(next.hostname, feed.feedHosts)) throw new Error('Redirección fuera del medio');
        url = next;
        continue;
      }
      const type = res.headers.get('Content-Type') ?? '';
      if (res.status !== 200 || !/xml|rss/i.test(type)) {
        await res.body?.cancel();
        throw new Error(res.status !== 200 ? `HTTP ${res.status}` : 'No es un RSS');
      }
      return decodeXml(await readCapped(res), type);
    }
    throw new Error('Demasiadas redirecciones');
  } finally {
    clearTimeout(timer);
  }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const url = new URL(req.url);
  // Volver a entrar: la app instalada no pasa por la red al abrirse (service worker), así que cuando caduca
  // la sesión de Cloudflare Access hay que navegar a una ruta que sí vaya a la red. Access pide el código y,
  // ya dentro, esta ruta devuelve a la app.
  if (url.pathname === '/api/entrar') return new Response(null, { status: 302, headers: { Location: '/', 'Cache-Control': 'no-store' } });
  // ¿Sigue abierta la sesión? Con la sesión caducada Access responde con una redirección antes de llegar aquí.
  if (url.pathname === '/api/ping') return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  if (url.pathname !== '/api/rss') return fail(404, 'No existe');
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Método no permitido');
  // Navegadores: solo la propia app ('same-origin') o abrir el enlace a mano ('none').
  const site = req.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') return fail(403, 'Solo desde la app');
  const feed = feedById(url.searchParams.get('f') ?? '');
  if (!feed) return fail(400, 'Medio desconocido');

  const now = deps.now();
  const hit = memo.get(feed.id);
  if (hit && now - hit.at < TTL_MS) return withBody(hit.body);
  try {
    const items = extractRss(await fetchFeed(feed, deps), feed);
    if (!items.length) throw new Error('Sin titulares');
    const body: ProxyBody = { feed: feed.id, source: feed.source, fetchedAt: now, items };
    const text = JSON.stringify(body);
    memo.set(feed.id, { at: now, fetchedAt: now, body: text });
    return withBody(text);
  } catch {
    // Si el medio falla, mejor la copia anterior (hasta 24 h) que nada. Se reintenta al cabo de un
    // minuto, no en cada petición: si no, cada visita esperaría los 6 s del tiempo máximo.
    if (hit && now - hit.fetchedAt < STALE_MAX_MS) {
      memo.set(feed.id, { ...hit, at: now - TTL_MS + RETRY_MS });
      return withBody(hit.body);
    }
    return fail(502, 'El medio no responde');
  }
}

function withBody(text: string): Response {
  // 'private': la respuesta va detrás del inicio de sesión (Cloudflare Access), no a cachés compartidas.
  const res = json(null, 200, 'private, max-age=600');
  return new Response(text, { status: 200, headers: res.headers });
}
