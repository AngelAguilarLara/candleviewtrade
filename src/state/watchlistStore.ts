import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type WatchSort = 'manual' | 'change';

/**
 * Identificador de mercado `MERCADO:SÍMBOLO` (p. ej. `BINANCE:BTCUSDT`), para poder mezclar
 * cripto con acciones/forex más adelante sin migrar los favoritos.
 */
export type MarketId = string;

export function marketId(exchange: string, symbol: string): MarketId {
  return `${exchange}:${symbol}`;
}

export function splitMarketId(id: MarketId): { exchange: string; symbol: string } {
  const i = id.indexOf(':');
  return i < 0 ? { exchange: 'BINANCE', symbol: id } : { exchange: id.slice(0, i), symbol: id.slice(i + 1) };
}

export const DEFAULT_FAVORITES: MarketId[] = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'PEPEUSDT'].map(
  (s) => marketId('BINANCE', s),
);
const MAX_RECENTS = 8;
export const MAX_FAVORITES = 50;

interface WatchlistState {
  favorites: string[];
  recents: string[];
  sort: WatchSort;
  /** Último favorito quitado, para "Deshacer". */
  lastRemoved: { symbol: string; index: number } | null;
  isFavorite: (symbol: string) => boolean;
  /** Devuelve false si no cabe (máximo MAX_FAVORITES). */
  toggleFavorite: (symbol: string) => boolean;
  removeFavorite: (symbol: string) => void;
  undoRemove: () => void;
  addRecent: (symbol: string) => void;
  clearRecents: () => void;
  setSort: (s: WatchSort) => void;
}

export const useWatchlist = create<WatchlistState>()(
  persist(
    (set, get) => ({
      favorites: DEFAULT_FAVORITES,
      recents: [],
      sort: 'manual',
      lastRemoved: null,
      isFavorite: (symbol) => get().favorites.includes(symbol),
      toggleFavorite: (symbol) => {
        if (get().favorites.includes(symbol)) {
          get().removeFavorite(symbol);
          return true;
        }
        if (get().favorites.length >= MAX_FAVORITES) return false;
        set((s) => ({ favorites: [...s.favorites, symbol], lastRemoved: null }));
        return true;
      },
      removeFavorite: (symbol) =>
        set((s) => {
          const index = s.favorites.indexOf(symbol);
          if (index < 0) return {};
          return { favorites: s.favorites.filter((f) => f !== symbol), lastRemoved: { symbol, index } };
        }),
      undoRemove: () =>
        set((s) => {
          const r = s.lastRemoved;
          if (!r || s.favorites.includes(r.symbol)) return { lastRemoved: null };
          const favorites = s.favorites.slice();
          favorites.splice(Math.min(r.index, favorites.length), 0, r.symbol);
          return { favorites, lastRemoved: null };
        }),
      addRecent: (symbol) =>
        set((s) => ({ recents: [symbol, ...s.recents.filter((r) => r !== symbol)].slice(0, MAX_RECENTS) })),
      clearRecents: () => set({ recents: [] }),
      setSort: (sort) => set({ sort }),
    }),
    {
      name: 'cvt:watchlist',
      version: 2,
      partialize: (s) => ({ favorites: s.favorites, recents: s.recents, sort: s.sort }),
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<Pick<WatchlistState, 'favorites' | 'recents' | 'sort'>>;
        if (version < 2) {
          const withPrefix = (l: string[]) => l.map((s) => (s.includes(':') ? s : marketId('BINANCE', s)));
          // Solo los campos presentes: un `undefined` pisaría el valor por defecto al fusionar.
          const out: Partial<Pick<WatchlistState, 'favorites' | 'recents' | 'sort'>> = { sort: 'manual' };
          if (Array.isArray(p.favorites)) out.favorites = withPrefix(p.favorites);
          if (Array.isArray(p.recents)) out.recents = withPrefix(p.recents);
          return out;
        }
        return p;
      },
    },
  ),
);
