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
}

export const useKeys = create<KeysState>()(
  persist(
    (set) => ({
      twelveData: '',
      setTwelveData: (k) => set({ twelveData: k.trim() }),
      clearTwelveData: () => set({ twelveData: '' }),
    }),
    { name: 'cvt:keys', version: 1, partialize: (s) => ({ twelveData: s.twelveData }) },
  ),
);

/** "••••a3f9": para enseñar qué clave hay sin mostrarla entera. */
export function maskKey(k: string): string {
  return k ? `••••${k.slice(-4)}` : '';
}
