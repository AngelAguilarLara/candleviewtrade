/**
 * Atajos de teclado: no actúan si se escribe en un campo, ni con una capa, una ayuda o el diálogo de
 * Ajustes (escritorio) abiertos, para no apilar diálogos ni tocar lo que hay debajo.
 */
export function shortcutsBlocked(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return true;
  return !!(
    history.state?.overlay ||
    history.state?.help ||
    (location.hash.startsWith('#/ajustes') && window.matchMedia('(min-width: 768px)').matches)
  );
}
