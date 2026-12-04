import { useEffect, useState } from 'react';
import { readMeta, writeMeta } from '../cache/db';
import { FINNHUB_REST } from '../stocks/finnhub';
import { mergeNews, parseFinnhubNews, parseRss, RSS_FEEDS, validStored, type NewsItem } from './parse';

/**
 * Carga de noticias con caché POR FUENTE (cambiar de gráfico no vuelve a pedir las portadas):
 * memoria → IndexedDB (sin conexión) → red. Tiempo de espera corto: una fuente lenta no bloquea a las demás.
 */

/** Cada cuánto se renuevan. */
export const NEWS_TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 6_000;
/** Titulares que se guardan por fuente. */
const KEEP = 40;

export interface NewsResult {
  items: NewsItem[];
  /** Si algo viene de la copia guardada (no se pudo renovar): la hora de esa copia. null = al día. */
  savedAt: number | null;
  /** No hay nada que enseñar porque falló la red y no había copia. */
  failed: boolean;
}

interface Entry {
  items: NewsItem[];
  at: number;
  /** true = recién traído de la red; false = copia de IndexedDB. */
  fresh: boolean;
}

const memory = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry | null>>();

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

/** Una fuente: memoria al día → red (y se guarda) → copia guardada. null = nada de nada. */
function loadSource(key: string, fetchItems: () => Promise<NewsItem[]>, now = Date.now()): Promise<Entry | null> {
  const mem = memory.get(key);
  if (mem?.fresh && now - mem.at < NEWS_TTL_MS) return Promise.resolve(mem);
  let p = inflight.get(key);
  if (!p) {
    p = (async () => {
      try {
        const items = (await fetchItems()).sort((a, b) => b.publishedAt - a.publishedAt).slice(0, KEEP);
        const e: Entry = { items, at: Date.now(), fresh: true };
        memory.set(key, e);
        void writeMeta(`news:${key}`, items);
        return e;
      } catch {
        if (mem) return mem;
        const rec = await readMeta<unknown>(`news:${key}`);
        if (!rec) return null;
        const e: Entry = { items: validStored(rec.value), at: rec.savedAt, fresh: false };
        memory.set(key, e);
        return e;
      }
    })().finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

/** Portadas de economía en español (Cinco Días y El País), juntas y sin repetidos. */
export async function loadSpanishNews(): Promise<NewsResult> {
  const entries = await Promise.all(
    RSS_FEEDS.map((f) => loadSource(`rss:${f.id}`, async () => parseRss(await fetchText(f.url), f.source))),
  );
  const ok = entries.filter((e): e is Entry => e !== null);
  const stale = ok.filter((e) => !e.fresh);
  return {
    items: mergeNews(...ok.map((e) => e.items)),
    savedAt: stale.length ? Math.min(...stale.map((e) => e.at)) : null,
    failed: ok.length === 0,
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
  return { items: e ? mergeNews(e.items) : [], savedAt: e && !e.fresh ? e.at : null, failed: !e };
}

/** Para "Borrar caché local" y los tests. */
export function resetNewsMemory() {
  memory.clear();
}

/**
 * Hook: carga al montar (si `enabled`) y renueva cada 10 min mientras la pestaña está a la vista.
 * `key` identifica lo que se pide (al cambiar, se vuelve a cargar).
 */
export function useNews(key: string | null, load: () => Promise<NewsResult>): NewsResult | null {
  const [state, setState] = useState<{ key: string | null; r: NewsResult | null }>({ key: null, r: null });
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const run = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void load().then((r) => {
        if (alive) setState({ key, r });
      });
    };
    run();
    const t = setInterval(run, NEWS_TTL_MS + 5_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
    // `load` cambia con cada render; lo que importa es `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state.key === key ? state.r : null;
}
