import { useSyncExternalStore } from 'react';
import { useSettings, type Palette, type ThemePref } from '../state/settingsStore';

/** Evento que avisa de que han cambiado los colores efectivos (tema, paleta o tema del sistema). */
export const THEME_EVENT = 'cvt:theme';

function apply(theme: ThemePref, palette: Palette) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  if (palette === 'verde-rojo') root.removeAttribute('data-palette');
  else root.setAttribute('data-palette', palette);
  // Barra del navegador/PWA del mismo color que el fondo.
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** Aplica tema/paleta al arrancar y cada vez que cambian (ajustes o sistema). */
export function initTheme() {
  const s = useSettings.getState();
  apply(s.theme, s.palette);
  useSettings.subscribe((st, prev) => {
    if (st.theme !== prev.theme || st.palette !== prev.palette) apply(st.theme, st.palette);
  });
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    const cur = useSettings.getState();
    apply(cur.theme, cur.palette);
  });
}

function subscribeTheme(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}
function isLightNow(): boolean {
  const t = document.documentElement.getAttribute('data-theme');
  if (t) return t === 'light';
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false;
}
/** ¿Se está viendo el tema claro? (ajuste o, con "Sistema", el del dispositivo). */
export function useIsLightTheme(): boolean {
  return useSyncExternalStore(subscribeTheme, isLightNow, () => false);
}
