import { useSyncExternalStore } from 'react';
import { formatRoute, parseRoute, type Route } from '../core/route';

/**
 * Enrutado por hash + capas (búsqueda) en el historial, para que el botón/gesto "atrás"
 * del móvil cierre la búsqueda antes de salir de la app.
 */

type HistoryState = { cvtBase?: true; overlay?: string } | null;

const listeners = new Set<() => void>();
let snapshot: { hash: string; overlay: string | null } = read();

function read() {
  const st = (typeof history !== 'undefined' ? history.state : null) as HistoryState;
  return { hash: typeof location !== 'undefined' ? location.hash : '', overlay: st?.overlay ?? null };
}

function emit() {
  const next = read();
  if (next.hash === snapshot.hash && next.overlay === snapshot.overlay) return;
  snapshot = next;
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', emit);
  window.addEventListener('hashchange', emit);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useRouteState() {
  return useSyncExternalStore(subscribe, () => snapshot);
}

export function currentRoute(): Route | null {
  return parseRoute(location.hash);
}

/** Cambia de ruta. `replace` no añade entrada al historial (p. ej. al cambiar de temporalidad). */
export function navigate(route: Route, opts: { replace?: boolean } = {}) {
  const url = formatRoute(route);
  const st = history.state as HistoryState;
  // Si había una capa abierta, la nueva ruta la sustituye (no dejar la capa "debajo").
  if (opts.replace || st?.overlay) history.replaceState(st?.cvtBase ? { cvtBase: true } : null, '', url);
  else history.pushState(null, '', url);
  emit();
}

/**
 * Al arrancar: si no hay ruta válida, se fija `fallback` sin añadir historial. Si se entra directamente
 * en un gráfico, se inserta "Mercados" debajo para que "atrás" no saque de la app.
 */
export function initRouter(fallback: Route) {
  const r = currentRoute();
  const st = history.state as HistoryState;
  if (!r) {
    history.replaceState({ cvtBase: true }, '', formatRoute(fallback));
  } else if (r.view === 'chart' && !st?.cvtBase && !st?.overlay) {
    const url = location.hash;
    history.replaceState({ cvtBase: true }, '', formatRoute({ view: 'markets' }));
    history.pushState(null, '', url);
  }
  emit();
}

/** Abre una capa (búsqueda) como entrada del historial. */
export function openOverlay(name: string) {
  if ((history.state as HistoryState)?.overlay === name) return;
  history.pushState({ overlay: name }, '', location.hash);
  emit();
}

/** Cierra la capa con "atrás" si sigue abierta (evita el doble retroceso). */
export function closeOverlay() {
  if ((history.state as HistoryState)?.overlay) history.back();
}
