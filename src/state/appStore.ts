import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Timeframe } from '../core/types';

interface AppState {
  symbol: string;
  timeframe: Timeframe;
  setSymbol: (s: string) => void;
  setTimeframe: (tf: Timeframe) => void;
  /** Recuerda el último gráfico abierto (para el próximo arranque sin enlace). */
  remember: (symbol: string, tf: Timeframe) => void;
}

/**
 * Último gráfico abierto, recordado entre visitas (la fuente de verdad en uso es la ruta).
 * Arranque sin configuración: BTC/USDT 15m.
 */
export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      symbol: 'BTCUSDT',
      timeframe: '15m',
      setSymbol: (symbol) => set({ symbol }),
      setTimeframe: (timeframe) => set({ timeframe }),
      remember: (symbol, timeframe) => set({ symbol, timeframe }),
    }),
    { name: 'cvt:app', version: 1 },
  ),
);
