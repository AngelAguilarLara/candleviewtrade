import { useEffect, useState } from 'react';
import { fetchOpen7d } from './rest';
import { knownBinanceHostId, resolveBinanceHost } from './hosts';

/**
 * Precio de hace 7 días de un par de Binance, para el "cambio en 7 días" del panel.
 * Se pide al abrir el panel (no en cada tick) y se recuerda unos minutos: la apertura de una
 * ventana de 7 días apenas se mueve en ese tiempo.
 */
const TTL_MS = 5 * 60_000;
const cache = new Map<string, { open: number; at: number }>();
const inflight = new Map<string, Promise<number | null>>();

/** Si falla la red, una apertura recordada vale como mucho esto (luego "—"). */
const MAX_STALE_MS = 30 * 60_000;

export function loadOpen7d(symbol: string, now = Date.now()): Promise<number | null> {
  // Por host: binance.com y binance.us son mercados distintos.
  const key = `${knownBinanceHostId() ?? ''}:${symbol}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL_MS) return Promise.resolve(hit.open);
  let p = inflight.get(key);
  if (!p) {
    p = resolveBinanceHost()
      .then((h) => fetchOpen7d(h, symbol))
      .then((open) => {
        cache.set(key, { open, at: Date.now() });
        return open;
      })
      // Sin red u otro error: "—" (o el recordado, si es de hace poco).
      .catch(() => {
        const old = cache.get(key);
        return old && Date.now() - old.at < MAX_STALE_MS ? old.open : null;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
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
    // Algo más que el TTL: si coincidiera, la caché seguiría "fresca" por milisegundos y no se renovaría.
    const t = setInterval(run, TTL_MS + 5_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [symbol]);
  return state.symbol === symbol ? state.open : null;
}
