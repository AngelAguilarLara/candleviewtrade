import { useSyncExternalStore } from 'react';
import { formatRoute, parseRoute, type Route } from '../core/route';

/**
 * Enrutado por hash + capas (búsqueda) en el historial, para que el botón/gesto "atrás"
 * del móvil cierre la búsqueda antes de salir de la app.
 *
 * Todas las entradas que crea la app llevan `cvt: true` en `history.state`; así, al recargar,
 * se sabe que ya existen y no se vuelve a insertar la base.
 */
type HistoryState = {
  cvt?: true;
  /** Entrada base ("Mercados") bajo un enlace profundo. */
  cvtBase?: true;
  /** El gráfico se abrió encima de Mercados: la pestaña Mercados vuelve atrás en vez de apilar. */
  fromMarkets?: true;
  overlay?: string;
  /** Capa que había debajo al abrir esta (p. ej. Ajustes bajo una lección), para cerrarlas juntas. */
  under?: string;
  /**
   * Ayuda "¿Qué es esto?" abierta (id del glosario). Va APARTE de `overlay` para poder apilarse
   * encima de otra capa (p. ej. la hoja de Indicadores) sin desmontarla.
   */
  help?: string;
} | null;

const listeners = new Set<() => void>();
let snapshot: { hash: string; overlay: string | null; help: string | null } = read();
/** `history.back()` es asíncrono: evita retroceder dos veces si se pulsa "Cancelar" deprisa. */
let closing = false;
/** Qué hacer cuando termine el "atrás" de `closeOverlaysThen` (es asíncrono). */
let afterPop: (() => void) | null = null;

function state(): HistoryState {
  return (typeof history !== 'undefined' ? history.state : null) as HistoryState;
}

function read() {
  const st = state();
  return {
    hash: typeof location !== 'undefined' ? location.hash : '',
    overlay: st?.overlay ?? null,
    help: st?.help ?? null,
  };
}

function emit() {
  closing = false;
  const next = read();
  if (next.hash !== snapshot.hash || next.overlay !== snapshot.overlay || next.help !== snapshot.help) {
    snapshot = next;
    listeners.forEach((l) => l());
  }
  const after = afterPop;
  afterPop = null;
  after?.();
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

/**
 * Cambia de ruta. `replace` no añade entrada (p. ej. al cambiar de temporalidad).
 * `fromMarkets`: el gráfico se abre desde la lista (móvil).
 */
export function navigate(route: Route, opts: { replace?: boolean; fromMarkets?: boolean } = {}) {
  const url = formatRoute(route);
  const st = state();
  if (st?.overlay || st?.help) {
    // La nueva ruta sustituye la capa (no dejar la búsqueda o una ayuda "debajo").
    history.replaceState({ cvt: true }, '', url);
  } else if (opts.replace) {
    // Se conservan las marcas de la entrada actual (base / abierta desde Mercados).
    const keep: HistoryState = { cvt: true };
    if (st?.cvtBase) keep.cvtBase = true;
    // La marca "abierto desde Mercados" se conserva al pasar por Ajustes, para que la pestaña
    // Mercados vuelva atrás en vez de apilar otra entrada.
    if (st?.fromMarkets && route.view !== 'markets') keep.fromMarkets = true;
    history.replaceState(keep, '', url);
  } else {
    history.pushState(opts.fromMarkets ? { cvt: true, fromMarkets: true } : { cvt: true }, '', url);
  }
  emit();
}

/**
 * Pestañas de primer nivel (Mercados, Ajustes): si el gráfico se abrió desde la lista, primero
 * se vuelve atrás (a la base) para no apilar entradas; si no, se sustituye la actual.
 */
export function goToTab(route: Route) {
  if (state()?.fromMarkets && !closing && route.view === 'markets') {
    closing = true;
    history.back();
  } else {
    navigate(route, { replace: true });
  }
}

/**
 * Al arrancar: si no hay ruta válida, se fija `fallback` sin añadir historial. Si se entra directamente
 * en un gráfico (entrada que no es de la app), se inserta "Mercados" debajo para que "atrás" no saque
 * de la app. Al recargar una entrada propia no se toca nada.
 */
export function initRouter(fallback: Route) {
  const r = currentRoute();
  const st = state();
  if (!r) {
    history.replaceState({ cvt: true, cvtBase: true }, '', formatRoute(fallback));
  } else if (!st?.cvt) {
    if (r.view === 'chart') {
      const url = location.hash;
      history.replaceState({ cvt: true, cvtBase: true }, '', formatRoute({ view: 'markets' }));
      history.pushState({ cvt: true, fromMarkets: true }, '', url);
    } else {
      history.replaceState({ cvt: true, cvtBase: true }, '', location.hash);
    }
  }
  emit();
}

/** Abre una capa (búsqueda) como entrada del historial. */
export function openOverlay(name: string) {
  if (state()?.overlay === name) return;
  const under = state()?.overlay;
  history.pushState(under ? { cvt: true, overlay: name, under } : { cvt: true, overlay: name }, '', location.hash);
  emit();
}

/**
 * Cierra la capa abierta y la que tenga debajo (lección encima de Ajustes) volviendo atrás en el
 * historial, sin dejar entradas viejas; después llama a `then`. Sin capa, lo llama ya.
 */
export function closeOverlaysThen(then: () => void) {
  const st = state();
  if (!st?.overlay || closing) return then();
  closing = true;
  afterPop = then;
  history.go(st.under ? -2 : -1);
}

/** Cierra la capa con "atrás" si sigue abierta (una sola vez aunque se llame varias). */
export function closeOverlay() {
  if (!state()?.overlay || closing) return;
  closing = true;
  history.back();
}

/** Abre la ayuda `id` ENCIMA de lo que haya (también de otra capa, que sigue montada debajo). */
export function openHelp(id: string) {
  const st = state();
  if (st?.help === id) return;
  // Solo se copia la capa de debajo (no `fromMarkets`/`cvtBase`, que son de la entrada de la ruta).
  history.pushState(
    st?.overlay ? { cvt: true, overlay: st.overlay, help: id } : { cvt: true, help: id },
    '',
    location.hash,
  );
  emit();
}

/** Cierra la ayuda con "atrás" (una sola vez aunque se llame varias). */
export function closeHelp() {
  if (!state()?.help || closing) return;
  closing = true;
  history.back();
}
