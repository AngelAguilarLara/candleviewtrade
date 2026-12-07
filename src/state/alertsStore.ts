import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { alertDirection, MAX_ALERTS, MAX_FIRED, type FiredAlert, type PriceAlert } from '../core/alerts';

interface AlertsState {
  alerts: PriceAlert[];
  /** Los que ya saltaron (los más recientes primero), para poder verlos después. */
  fired: FiredAlert[];
  /** Crea un aviso. Devuelve un motivo si no se puede. */
  add: (market: string, label: string, target: number, current: number) => 'ok' | 'same' | 'full';
  remove: (id: string) => void;
  /** Mueve los avisos que han saltado a "ya saltaron". */
  fire: (hits: { id: string; price: number }[]) => FiredAlert[];
  clearFired: () => void;
}

export const useAlerts = create<AlertsState>()(
  persist(
    (set, get) => ({
      alerts: [],
      fired: [],
      add: (market, label, target, current) => {
        const direction = alertDirection(target, current);
        if (!direction) return 'same';
        if (get().alerts.length >= MAX_ALERTS) return 'full';
        const a: PriceAlert = { id: `${market}|${target}|${Date.now()}`, market, label, target, direction, from: current, createdAt: Date.now() };
        set((s) => ({ alerts: [...s.alerts, a] }));
        return 'ok';
      },
      remove: (id) => set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),
      fire: (hits) => {
        const byId = new Map(hits.map((h) => [h.id, h.price]));
        const now = Date.now();
        const done: FiredAlert[] = get()
          .alerts.filter((a) => byId.has(a.id))
          .map((a) => ({ ...a, firedAt: now, price: byId.get(a.id)! }));
        if (!done.length) return [];
        set((s) => ({
          alerts: s.alerts.filter((a) => !byId.has(a.id)),
          fired: [...done, ...s.fired].slice(0, MAX_FIRED),
        }));
        return done;
      },
      clearFired: () => set({ fired: [] }),
    }),
    { name: 'cvt:alerts', version: 1 },
  ),
);
