import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Timeframe } from '../core/types';

interface AppState {
  /** Mercado del último gráfico: BINANCE, US o FX. */
  exchange: string;
  symbol: string;
  timeframe: Timeframe;
  /** Recuerda el último gráfico abierto (para el próximo arranque sin enlace). */
  remember: (exchange: string, symbol: string, tf: Timeframe) => void;
}

/**
 * Último gráfico abierto, recordado entre visitas (la fuente de verdad en uso es la ruta).
 * Arranque sin configuración: BTC/USDT 15m.
 */
export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      exchange: 'BINANCE',
      symbol: 'BTCUSDT',
      timeframe: '15m',
      remember: (exchange, symbol, timeframe) => set({ exchange, symbol, timeframe }),
    }),
    {
      name: 'cvt:app',
      version: 2,
      partialize: (s) => ({ exchange: s.exchange, symbol: s.symbol, timeframe: s.timeframe }),
      // v1 solo guardaba el símbolo (siempre de Binance).
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<Pick<AppState, 'exchange' | 'symbol' | 'timeframe'>>;
        return {
          exchange: version < 2 ? 'BINANCE' : (p.exchange ?? 'BINANCE'),
          symbol: p.symbol ?? 'BTCUSDT',
          timeframe: p.timeframe ?? '15m',
        };
      },
    },
  ),
);
