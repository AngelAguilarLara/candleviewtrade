import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Envoltorio de una capa que se descarga aparte (React.lazy). Mientras llega el código no pinta nada
 * (suele tardar milisegundos y la app ya la precarga en segundo plano).
 *
 * Foco: las capas guardan el elemento con foco al montarse para devolvérselo al cerrar. Si la capa
 * llega tarde, el resto de la app ya está `inert` y el navegador ha quitado ese foco; por eso se
 * guarda aquí, al abrir, y se devuelve al cerrar (cuando el resto ya no está `inert`).
 */
export function LazyLayer({ children }: { children: React.ReactNode }) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const a = document.activeElement as HTMLElement | null;
    opener.current = a && a !== document.body ? a : null;
  }, []);
  useEffect(
    () => () => {
      const el = opener.current;
      if (el?.isConnected && document.activeElement !== el) el.focus();
    },
    [],
  );
  return <Suspense fallback={null}>{children}</Suspense>;
}
