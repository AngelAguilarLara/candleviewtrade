import { useEffect } from 'react';
import { triggeredAlerts, type FiredAlert } from '../../core/alerts';
import { formatPriceCompact } from '../../core/format/price';
import { useAlerts } from '../../state/alertsStore';
import { liveMarket } from '../../state/liveMarket';
import { boardKey, marketBoard } from '../../state/marketBoard';
import { splitMarketId } from '../../state/watchlistStore';
import { useToast } from '../../ui/toast';

/** Decimales para escribir el precio del aviso: los del objetivo, con un mínimo de 2. */
function digits(n: number): number {
  const s = String(n);
  const i = s.indexOf('.');
  return Math.min(10, Math.max(2, i < 0 ? 0 : s.length - i - 1));
}

export function alertText(a: FiredAlert): string {
  const verb = a.direction === 'up' ? 'ha subido a' : 'ha bajado a';
  return `${a.label} ${verb} ${formatPriceCompact(a.target, digits(a.target))} (ahora ${formatPriceCompact(a.price, digits(a.target))})`;
}

/**
 * Vigila los avisos de precio mientras la app está abierta. Precios que valen: el del gráfico abierto (si llega
 * en vivo) y los de la lista de mercados en vivo (cripto). Los guardados en caché NUNCA hacen saltar un aviso.
 */
export function AlertWatcher({ market, onOpen }: { market: string; onOpen: (market: string) => void }) {
  useEffect(() => {
    const check = () => {
      const { alerts, fire } = useAlerts.getState();
      if (!alerts.length) return;
      const prices = new Map<string, number>();
      for (const a of alerts) {
        if (prices.has(a.market)) continue;
        if (a.market === market) {
          const lm = liveMarket.get();
          if (lm.last && lm.dataAt === null && (lm.status === 'live' || lm.status === 'delayed')) {
            prices.set(a.market, lm.last.close);
            continue;
          }
        }
        const { exchange, symbol } = splitMarketId(a.market);
        const e = marketBoard.get(boardKey(exchange, symbol));
        if (e.ticker && e.savedAt === null && e.ticker.last > 0) prices.set(a.market, e.ticker.last);
      }
      const hits = triggeredAlerts(alerts, prices);
      if (!hits.length) return;
      const done = fire(hits.map((h) => ({ id: h.id, price: prices.get(h.market)! })));
      notify(done, onOpen);
    };
    check();
    const offLive = liveMarket.subscribe(check);
    const offBoard = marketBoard.subscribeAny(check);
    const offStore = useAlerts.subscribe(check);
    return () => {
      offLive();
      offBoard();
      offStore();
    };
  }, [market, onOpen]);
  return null;
}

function notify(done: FiredAlert[], onOpen: (market: string) => void) {
  if (!done.length) return;
  const first = done[0];
  const more = done.length > 1 ? ` (y ${done.length - 1} aviso${done.length > 2 ? 's' : ''} más)` : '';
  useToast.getState().show(`🔔 ${alertText(first)}${more}`, { label: 'Ver', run: () => onOpen(first.market) }, 15_000);
  try {
    navigator.vibrate?.([120, 60, 120]);
  } catch {
    /* sin vibración */
  }
  // Con la app en segundo plano, además, una notificación del sistema (solo si se dio permiso en la hoja de avisos).
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState === 'hidden') {
    for (const a of done) {
      try {
        new Notification('Aviso de precio · CandleViewTrade', { body: alertText(a), tag: a.id, icon: '/pwa-192x192.png' });
      } catch {
        /* algunos móviles solo permiten notificaciones desde el service worker: basta con el aviso en la app */
      }
    }
  }
}
