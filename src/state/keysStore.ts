import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Claves de API del usuario (cuentas gratuitas). Se guardan SOLO en este dispositivo (localStorage)
 * y solo se envían al host de su proveedor (ver data/stocks/twelveData.ts). Nunca en la URL de la app,
 * ni en el código, ni en logs.
 */
interface KeysState {
  twelveData: string;
  setTwelveData: (k: string) => void;
  clearTwelveData: () => void;
  /** Opcional: Finnhub da el precio al segundo de bolsa (y quizá divisas) por WebSocket. */
  finnhub: string;
  setFinnhub: (k: string) => void;
  clearFinnhub: () => void;
}

export const useKeys = create<KeysState>()(
  persist(
    (set) => ({
      twelveData: '',
      setTwelveData: (k) => set({ twelveData: k.trim() }),
      clearTwelveData: () => set({ twelveData: '' }),
      finnhub: '',
      setFinnhub: (k) => set({ finnhub: k.trim() }),
      clearFinnhub: () => set({ finnhub: '' }),
    }),
    {
      name: 'cvt:keys',
      version: 2,
      partialize: (s) => ({ twelveData: s.twelveData, finnhub: s.finnhub }),
      // v1 solo tenía Twelve Data: se conserva y Finnhub empieza vacía.
      migrate: (persisted) => ({ finnhub: '', ...((persisted ?? {}) as object) }),
    },
  ),
);

/** "••••a3f9": para enseñar qué clave hay sin mostrarla entera. */
export function maskKey(k: string): string {
  return k ? `••••${k.slice(-4)}` : '';
}
