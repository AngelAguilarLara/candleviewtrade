import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSettings } from '../state/settingsStore';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
  );
}

/**
 * Destello al cambiar un precio: como mucho uno cada `minGapMs` para no cansar la vista.
 * Devuelve la clase CSS y una clave para reiniciar la animación.
 */
export function usePriceFlash(
  price: number | null | undefined,
  /** `armed: false` (p. ej. precio guardado): sin destello, ni en el salto al primer precio vivo. */
  { minGapMs = 500, armed = true }: { minGapMs?: number; armed?: boolean } = {},
) {
  const prev = useRef<number | null>(null);
  const last = useRef(0);
  const wasArmed = useRef(armed);
  const [flash, setFlash] = useState<{ dir: 'up' | 'down'; key: number } | null>(null);
  const enabled = useSettings((s) => s.flashes);
  useEffect(() => {
    if (price === null || price === undefined) return;
    const p = prev.current;
    prev.current = price;
    const justArmed = armed && !wasArmed.current;
    wasArmed.current = armed;
    if (!armed || justArmed) {
      setFlash(null);
      return;
    }
    if (p === null || p === price) return;
    const now = performance.now();
    if (now - last.current < minGapMs) return;
    last.current = now;
    setFlash({ dir: price > p ? 'up' : 'down', key: now });
  }, [price, minGapMs, armed]);
  if (!enabled) return { className: '', key: undefined };
  return { className: flash ? (flash.dir === 'up' ? 'flash-up' : 'flash-down') : '', key: flash?.key };
}
