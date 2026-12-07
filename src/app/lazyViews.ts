import { lazy } from 'react';

/**
 * Vistas que no hacen falta para el primer pintado: se descargan aparte para que la app arranque
 * antes. Para que no haya espera al abrirlas, se precargan en segundo plano cuando la app ya está
 * cargada y el navegador está libre.
 */
const loadSettings = () => import('../features/settings/SettingsView');
const loadSearch = () => import('../features/search/SearchOverlay');
const loadHelp = () => import('../features/help/HelpSheet');
const loadHeatmap = () => import('../features/heatmap/HeatmapSheet');
const loadAlerts = () => import('../features/alerts/AlertsSheet');
const loadCompare = () => import('../features/compare/CompareSheet');
const loadLesson = () => import('../features/lessons/LessonSheet');

export const SettingsView = lazy(() => loadSettings().then((m) => ({ default: m.SettingsView })));
export const SearchOverlay = lazy(() => loadSearch().then((m) => ({ default: m.SearchOverlay })));
export const HelpSheet = lazy(() => loadHelp().then((m) => ({ default: m.HelpSheet })));
export const HeatmapSheet = lazy(() => loadHeatmap().then((m) => ({ default: m.HeatmapSheet })));
export const AlertsSheet = lazy(() => loadAlerts().then((m) => ({ default: m.AlertsSheet })));
export const CompareSheet = lazy(() => loadCompare().then((m) => ({ default: m.CompareSheet })));
export const LessonSheet = lazy(() => loadLesson().then((m) => ({ default: m.LessonSheet })));

/** Margen tras la carga para no competir con el histórico y el WebSocket del gráfico. */
const PRELOAD_DELAY_MS = 3000;

function preload() {
  // Un fallo aquí no importa: se reintenta al abrir la vista.
  for (const load of [loadSearch, loadSettings, loadHelp]) load().catch(() => {});
}

if (typeof window !== 'undefined' && !import.meta.env.SSR) {
  const schedule = () =>
    setTimeout(() => {
      if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 5000 });
      else preload();
    }, PRELOAD_DELAY_MS);
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
}
