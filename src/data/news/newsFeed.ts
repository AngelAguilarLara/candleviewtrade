import { useEffect, useRef, useState } from 'react';
import { readMeta, writeMeta } from '../cache/db';
import { FINNHUB_REST } from '../stocks/finnhub';
import { looksLikeLogin } from '../../core/access';
import { FEEDS, skipItem, type Feed } from './feeds';
import { fromProxy, mergeNews, parseFinnhubNews, parseRss, RSS_FEEDS, RSS_HOSTS, validStored, type NewsItem } from './parse';

/**
 * Carga de noticias con caché POR FUENTE (cambiar de gráfico no vuelve a pedir las portadas):
 * memoria → IndexedDB (sin conexión) → red. Tiempo de espera corto: una fuente lenta no bloquea a las demás.
 */

/** Cada cuánto se renuevan. */
export const NEWS_TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 6_000;
const PROXY_TIMEOUT_MS = 10_000;

/** Titulares que se guardan por fuente. */
const KEEP = 40;

export interface NewsResult {
  items: NewsItem[];
  /** Si algo viene de la copia guardada (no se pudo renovar): la hora de esa copia. null = al día. */
  savedAt: number | null;
  /** No hay nada que enseñar porque falló la red y no había copia. */
  failed: boolean;
  /** Por qué falló (si `failed`): sin conexión en el dispositivo, o el medio no respondió. */
  reason: 'offline' | 'error' | null;
  /** Medios que no han respondido y no tenían copia (lo que se ve está incompleto). */
  missing: string[];
  /** Medios de los que hay titulares (al día o guardados), en el orden de preferencia. */
  sources: string[];
  /** La sesión de la app (Cloudflare Access) ha caducado: faltan los medios del intermediario. */
  auth: boolean;
}

/** Titulares más viejos que esto no se enseñan (la portada guarda algunos de hace días). */
export const MAX_AGE_MS = 72 * 3600_000;

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

interface Entry {
  items: NewsItem[];
  at: number;
  /** true = recién traído de la red; false = copia (de IndexedDB o de memoria) que no se pudo renovar. */
  fresh: boolean;
  /** Cuándo falló la última descarga (para no reintentar en cada montaje). */
  failedAt?: number;
  /** El último fallo fue por la sesión caducada. */
  auth?: boolean;
}

/** La sesión de Cloudflare Access ha caducado (el intermediario redirige a la página de entrada). */
export class SessionExpired extends Error {}

/** Copias guardadas de más de 2 días no se enseñan (serían noticias viejas). */
const MAX_SAVED_MS = 2 * 86400_000;
/** Tras un fallo, no se reintenta antes de esto. */
const RETRY_MS = 60_000;

const memory = new Map<string, Entry>();
/** Último fallo de las fuentes que no tienen nada (ni en memoria ni guardado): no reintentar en cada montaje. */
const failures = new Map<string, { at: number; auth: boolean }>();
const inflight = new Map<string, Promise<Entry | null>>();
/** Sube al borrar la caché: una descarga que termine después ya no guarda nada. */
let generation = 0;

/**
 * Un medio a través del intermediario de la app (`/api/rss`, mismo origen). Con la cookie de Cloudflare
 * Access (`same-origin`) y sin seguir redirecciones: si la sesión ha caducado, Access redirige a su
 * página de entrada y eso se avisa aparte (no es "el medio no responde").
 */
async function fetchProxy(feed: Feed): Promise<NewsItem[]> {
  const ctl = new AbortController();
  // Más que el Worker (6 s hasta el medio, más redirecciones): si no, se cortaría justo antes de llegar.
  const t = setTimeout(() => ctl.abort(), PROXY_TIMEOUT_MS);
  try {
    const res = await fetch(`/api/rss?f=${encodeURIComponent(feed.id)}`, {
      signal: ctl.signal,
      credentials: 'same-origin',
      redirect: 'manual',
      headers: { Accept: 'application/json' },
    });
    if (looksLikeLogin(res)) throw new SessionExpired();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (!/application\/json/i.test(res.headers.get('Content-Type') ?? '')) throw new Error('No es JSON');
    return fromProxy(await res.json(), feed);
  } finally {
    clearTimeout(t);
  }
}

async function fetchText(url: string): Promise<string> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctl.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

/**
 * Una fuente: memoria al día → red (y se guarda) → copia guardada. null = nada de nada.
 * `hosts` limita los dominios de los enlaces de la copia guardada.
 */
function loadSource(
  key: string,
  fetchItems: () => Promise<NewsItem[]>,
  hosts?: readonly string[],
  now = Date.now(),
): Promise<Entry | null> {
  const mem = memory.get(key);
  if (mem?.fresh && now - mem.at < NEWS_TTL_MS) return Promise.resolve(mem);
  if (mem?.failedAt !== undefined && now - mem.failedAt < RETRY_MS) return Promise.resolve(mem);
  const failed = failures.get(key);
  if (!mem && failed !== undefined && now - failed.at < RETRY_MS) return Promise.resolve(null);
  const pending = inflight.get(key);
  if (pending) return pending;
  const gen = generation;
  const p: Promise<Entry | null> = (async () => {
    try {
      const items = (await fetchItems()).sort((a, b) => b.publishedAt - a.publishedAt).slice(0, KEEP);
      const e: Entry = { items, at: Date.now(), fresh: true };
      if (gen === generation) {
        memory.set(key, e);
        failures.delete(key);
        void writeMeta(`news:${key}`, items);
      }
      return e;
    } catch (err) {
      const failedAt = Date.now();
      const auth = err instanceof SessionExpired;
      let e: Entry | null = null;
      if (mem) e = { ...mem, fresh: false, failedAt, auth };
      else {
        const rec = await readMeta<unknown>(`news:${key}`, MAX_SAVED_MS);
        if (rec) e = { items: validStored(rec.value, hosts), at: rec.savedAt, fresh: false, failedAt, auth };
      }
      if (gen === generation) {
        if (e) memory.set(key, e);
        else failures.set(key, { at: failedAt, auth });
      }
      return e;
    }
  })().finally(() => {
    if (inflight.get(key) === p) inflight.delete(key);
  });
  inflight.set(key, p);
  return p;
}

/** Medios que solo se leen con el intermediario, en el orden de preferencia al quitar repetidos. */
const PROXY_FEEDS: readonly Feed[] = FEEDS.filter((f) => !('direct' in f && f.direct));

/**
 * Titulares de economía en español, juntos, sin repetidos y de las últimas 72 h. Cinco Días siempre (se lee
 * directamente: no gasta peticiones del intermediario); con `proxy`, también los medios del intermediario
 * (solo cuando se abren las noticias).
 */
export async function loadSpanishNews({ proxy = false, now = Date.now() }: { proxy?: boolean; now?: number } = {}): Promise<NewsResult> {
  const feeds: { feed: Feed; load: () => Promise<Entry | null> }[] = [
    ...RSS_FEEDS.map((f) => ({
      feed: f as Feed,
      load: () => loadSource(`rss:${f.id}`, async () => parseRss(await fetchText(f.url), f.source), RSS_HOSTS),
    })),
    ...(proxy ? PROXY_FEEDS.map((f) => ({ feed: f, load: () => loadSource(`rss:${f.id}`, () => fetchProxy(f), f.linkHosts) })) : []),
  ];
  const loaded = await Promise.all(feeds.map((f) => f.load()));
  // Otra vez el filtro de opinión y contenido de pago: una copia guardada pudo hacerse con un filtro anterior.
  const entries = loaded.map((e, i) => (e ? { ...e, items: e.items.filter((n) => !skipItem(feeds[i].feed, n.url, n.tags)) } : null));
  const ok = entries.filter((e): e is Entry => e !== null);
  const stale = ok.filter((e) => !e.fresh);
  const failed = ok.length === 0;
  const uniq = (xs: string[]) => [...new Set(xs)];
  const sources = uniq(feeds.filter((_, i) => entries[i]).map((f) => f.feed.source));
  const auth = feeds.some((f, i) => {
    const e = entries[i];
    return e ? e.auth === true : failures.get(`rss:${f.feed.id}`)?.auth === true;
  });
  return {
    items: mergeNews(...ok.map((e) => e.items)).filter((n) => now - n.publishedAt <= MAX_AGE_MS),
    savedAt: stale.length ? Math.min(...stale.map((e) => e.at)) : null,
    failed,
    reason: failed ? (isOffline() ? 'offline' : 'error') : null,
    // Un medio con dos feeds (Cinco Días) no falta si uno de ellos ha respondido.
    missing: uniq(feeds.filter((_, i) => !entries[i]).map((f) => f.feed.source)).filter((s) => !sources.includes(s)),
    sources,
    auth,
  };
}

const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Noticias de una empresa de EE. UU. en Finnhub (en inglés), de la última semana. La clave va en
 * `?token=` (CORS no admite la cabecera) y solo a finnhub.io; nunca aparece en errores (no se muestran).
 */
export async function loadCompanyNews(key: string, symbol: string): Promise<NewsResult> {
  const sym = symbol.toUpperCase();
  const e = await loadSource(`fh:${sym}`, async () => {
    const now = Date.now();
    const qs = new URLSearchParams({ symbol: sym, from: ymd(now - 7 * 86400_000), to: ymd(now), token: key });
    return parseFinnhubNews(JSON.parse(await fetchText(`${FINNHUB_REST}/company-news?${qs}`)));
  });
  return {
    items: e ? mergeNews(e.items) : [],
    savedAt: e && !e.fresh ? e.at : null,
    failed: !e,
    reason: e ? null : isOffline() ? 'offline' : 'error',
    missing: [],
    sources: e ? ['Finnhub'] : [],
    auth: false,
  };
}

/** Al volver la red: olvidar los fallos recientes para reintentar ya (no esperar al minuto). */
export function clearNewsFailures() {
  failures.clear();
  for (const [k, e] of memory) if (e.failedAt !== undefined) memory.set(k, { ...e, failedAt: undefined });
}

/** Para "Borrar caché local" y los tests. */
export function resetNewsMemory() {
  generation++;
  memory.clear();
  failures.clear();
  inflight.clear();
}

/**
 * Hook: carga al montar (también con la pestaña oculta: si no, al volver no habría nada) y renueva
 * cada 10 min mientras la pestaña está a la vista.
 * `key` identifica lo que se pide (al cambiar, se vuelve a cargar).
 */
export function useNews(key: string | null, load: () => Promise<NewsResult>): NewsResult | null {
  const [state, setState] = useState<{ key: string | null; r: NewsResult | null }>({ key: null, r: null });
  // El `load` más reciente (p. ej. con la clave de Finnhub nueva), sin reiniciar el intervalo.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const run = (first = false) => {
      if (!first && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void loadRef.current().then((r) => {
        if (alive) setState({ key, r });
      });
    };
    run(true);
    const t = setInterval(run, NEWS_TTL_MS + 5_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVis);
    // Vuelve la red: reintentar al momento (si no, "Sin conexión" duraría hasta 10 min con red).
    const onOnline = () => {
      clearNewsFailures();
      run();
    };
    window.addEventListener('online', onOnline);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', onOnline);
    };
  }, [key]);
  return state.key === key ? state.r : null;
}
