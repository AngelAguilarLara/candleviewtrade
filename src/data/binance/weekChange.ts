import { useEffect, useState } from 'react';
import { fetchOpen7d } from './rest';
import { resolveBinanceHost } from './hosts';

/**
 * Precio de hace 7 días de un par de Binance, para el "cambio en 7 días" del panel.
 * Se pide al abrir el panel (no en cada tick) y se recuerda unos minutos: la apertura de una
 * ventana de 7 días apenas se mueve en ese tiempo.
 */
const TTL_MS = 5 * 60_000;
const cache = new Map<string, { open: number; at: number }>();
const inflight = new Map<string, Promise<number | null>>();

export function loadOpen7d(symbol: string, now = Date.now()): Promise<number | null> {
  const hit = cache.get(symbol);
  if (hit && now - hit.at < TTL_MS) return Promise.resolve(hit.open);
  let p = inflight.get(symbol);
  if (!p) {
    p = resolveBinanceHost()
      .then((h) => fetchOpen7d(h, symbol))
      .then((open) => {
        cache.set(symbol, { open, at: Date.now() });
        return open;
      })
      // Sin red u otro error: se queda en "—" (y, si había uno recordado, se sigue usando).
      .catch(() => cache.get(symbol)?.open ?? null)
      .finally(() => inflight.delete(symbol));
    inflight.set(symbol, p);
  }
  return p;
}

/** Hook: precio de hace 7 días (null mientras no se sepa). `symbol` null = no aplica. */
export function useOpen7d(symbol: string | null): number | null {
  const [state, setState] = useState<{ symbol: string | null; open: number | null }>({ symbol: null, open: null });
  useEffect(() => {
    if (!symbol) return;
    let alive = true;
    const run = () =>
      void loadOpen7d(symbol).then((open) => {
        if (alive) setState({ symbol, open });
      });
    run();
    const t = setInterval(run, TTL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [symbol]);
  return state.symbol === symbol ? state.open : null;
}
