import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MAX_LINES_PER_MARKET, MAX_LINES_TOTAL, validLines, type PriceLineDrawing } from '../core/drawings';

interface DrawingsState {
  /** Líneas por mercado (`BINANCE:BTCUSDT`, `US:AAPL`…), las mismas en todas las temporalidades. */
  lines: Record<string, PriceLineDrawing[]>;
  /** Ya se enseñó la pista de la primera línea. */
  hinted: boolean;
  /** Añade una línea; devuelve su id, o el motivo si no cabe. */
  add: (market: string, price: number) => { id: string } | { full: 'market' | 'total' };
  move: (market: string, id: string, price: number) => void;
  remove: (market: string, id: string) => void;
  clear: (market: string) => void;
  /** Deshacer: deja las líneas del mercado como estaban. */
  restore: (market: string, lines: PriceLineDrawing[]) => void;
  setHinted: () => void;
}

const total = (lines: Record<string, PriceLineDrawing[]>) => Object.values(lines).reduce((n, l) => n + l.length, 0);

function withMarket(lines: Record<string, PriceLineDrawing[]>, market: string, next: PriceLineDrawing[]) {
  const out = { ...lines };
  if (next.length) out[market] = next;
  else delete out[market];
  return out;
}

export const useDrawings = create<DrawingsState>()(
  persist(
    (set, get) => ({
      lines: {},
      hinted: false,
      add: (market, price) => {
        const { lines } = get();
        const mine = lines[market] ?? [];
        if (mine.length >= MAX_LINES_PER_MARKET) return { full: 'market' };
        if (total(lines) >= MAX_LINES_TOTAL) return { full: 'total' };
        const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        set({ lines: withMarket(lines, market, [...mine, { id, price, createdAt: Date.now() }]) });
        return { id };
      },
      move: (market, id, price) => {
        if (!Number.isFinite(price) || price <= 0) return;
        const mine = get().lines[market];
        if (!mine) return;
        set((s) => ({ lines: withMarket(s.lines, market, mine.map((l) => (l.id === id ? { ...l, price } : l))) }));
      },
      remove: (market, id) =>
        set((s) => ({ lines: withMarket(s.lines, market, (s.lines[market] ?? []).filter((l) => l.id !== id)) })),
      clear: (market) => set((s) => ({ lines: withMarket(s.lines, market, []) })),
      restore: (market, lines) => set((s) => ({ lines: withMarket(s.lines, market, validLines(lines)) })),
      setHinted: () => set({ hinted: true }),
    }),
    {
      name: 'cvt:drawings',
      version: 1,
      // Al subir la versión, sin migrate zustand pasaría un estado vacío a merge y se perderían las líneas.
      migrate: (persisted) => persisted as DrawingsState,
      // Lo guardado se revisa siempre: un precio roto pintaría una línea imposible.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DrawingsState>;
        const lines: Record<string, PriceLineDrawing[]> = {};
        if (p.lines && typeof p.lines === 'object') {
          for (const [market, raw] of Object.entries(p.lines)) {
            const ok = validLines(raw);
            if (ok.length) lines[market] = ok;
          }
        }
        return { ...current, lines, hinted: p.hinted === true };
      },
      partialize: (s) => ({ lines: s.lines, hinted: s.hinted }),
    },
  ),
);

/** Estado de la pantalla (no se guarda): modo de colocar/mover y línea elegida. */
interface DrawUiState {
  /** 'place': el siguiente toque pone una línea; 'move': la elegida va adonde se toque. */
  mode: 'place' | 'move' | null;
  selected: string | null;
  setMode: (mode: DrawUiState['mode']) => void;
  select: (id: string | null) => void;
}

export const useDrawUi = create<DrawUiState>((set) => ({
  mode: null,
  selected: null,
  setMode: (mode) => set(mode === 'place' ? { mode, selected: null } : { mode }),
  select: (selected) => set({ selected, mode: null }),
}));
