import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MAX_LINES_PER_MARKET, MAX_LINES_TOTAL, validLines, type PriceLineDrawing } from '../core/drawings';
import { orderPoints, validTrends, type TrendLine, type TrendPoint } from '../core/trendLines';

interface DrawingsState {
  /** Líneas por mercado (`BINANCE:BTCUSDT`, `US:AAPL`…), las mismas en todas las temporalidades. */
  lines: Record<string, PriceLineDrawing[]>;
  /** Líneas inclinadas por mercado (cuentan para el mismo tope que las horizontales). */
  trends: Record<string, TrendLine[]>;
  /** Ya se enseñó la pista de la primera línea (horizontal / inclinada). */
  hinted: boolean;
  trendHinted: boolean;
  /** Añade una línea; devuelve su id, o el motivo si no cabe. */
  add: (market: string, price: number) => { id: string } | { full: 'market' | 'total' };
  /** Añade una línea inclinada (puntos de velas distintas). */
  addTrend: (
    market: string,
    p: TrendPoint,
    q: TrendPoint,
  ) => { id: string } | { full: 'market' | 'total' } | { same: true };
  /** Lleva un extremo a `to`; si cruza al otro, se intercambian. 'same': caería en la vela del otro extremo. */
  moveTrendPoint: (market: string, id: string, which: 'a' | 'b', to: TrendPoint) => 'ok' | 'same';
  removeTrend: (market: string, id: string) => void;
  restoreTrends: (market: string, trends: TrendLine[]) => void;
  move: (market: string, id: string, price: number) => void;
  remove: (market: string, id: string) => void;
  clear: (market: string) => void;
  /** Deshacer: deja las líneas del mercado como estaban. */
  restore: (market: string, lines: PriceLineDrawing[]) => void;
  setHinted: () => void;
  setTrendHinted: () => void;
}

const total = (m: Record<string, unknown[]>) => Object.values(m).reduce((n, l) => n + l.length, 0);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** ¿Cabe otro dibujo (horizontal o inclinado) en este mercado y en total? */
function room(s: Pick<DrawingsState, 'lines' | 'trends'>, market: string): 'market' | 'total' | null {
  const mine = (s.lines[market]?.length ?? 0) + (s.trends[market]?.length ?? 0);
  if (mine >= MAX_LINES_PER_MARKET) return 'market';
  if (total(s.lines) + total(s.trends) >= MAX_LINES_TOTAL) return 'total';
  return null;
}

function withMarket<T>(lines: Record<string, T[]>, market: string, next: T[]) {
  const out = { ...lines };
  if (next.length) out[market] = next;
  else delete out[market];
  return out;
}

/** Lo guardado, revisado siempre: un precio o punto roto pintaría una línea imposible. */
export function readSaved(persisted: unknown): Pick<DrawingsState, 'lines' | 'trends' | 'hinted' | 'trendHinted'> {
  const p = (persisted ?? {}) as Partial<DrawingsState>;
  const lines: Record<string, PriceLineDrawing[]> = {};
  if (p.lines && typeof p.lines === 'object') {
    for (const [market, raw] of Object.entries(p.lines)) {
      const ok = validLines(raw);
      if (ok.length) lines[market] = ok;
    }
  }
  const trends: Record<string, TrendLine[]> = {};
  if (p.trends && typeof p.trends === 'object') {
    for (const [market, raw] of Object.entries(p.trends)) {
      // El tope por mercado es compartido con las horizontales.
      const ok = validTrends(raw, Math.max(0, MAX_LINES_PER_MARKET - (lines[market]?.length ?? 0)));
      if (ok.length) trends[market] = ok;
    }
  }
  return { lines, trends, hinted: p.hinted === true, trendHinted: p.trendHinted === true };
}

export const useDrawings = create<DrawingsState>()(
  persist(
    (set, get) => ({
      lines: {},
      trends: {},
      hinted: false,
      trendHinted: false,
      add: (market, price) => {
        const s = get();
        const full = room(s, market);
        if (full) return { full };
        const id = newId();
        set({ lines: withMarket(s.lines, market, [...(s.lines[market] ?? []), { id, price, createdAt: Date.now() }]) });
        return { id };
      },
      addTrend: (market, p, q) => {
        const ab = orderPoints(p, q);
        if (!ab) return { same: true };
        const s = get();
        const full = room(s, market);
        if (full) return { full };
        const id = newId();
        const line: TrendLine = { id, a: ab[0], b: ab[1], createdAt: Date.now() };
        set({ trends: withMarket(s.trends, market, [...(s.trends[market] ?? []), line]) });
        return { id };
      },
      moveTrendPoint: (market, id, which, to) => {
        const mine = get().trends[market];
        const l = mine?.find((x) => x.id === id);
        if (!mine || !l || !Number.isFinite(to.price) || to.price <= 0) return 'ok';
        const ab = orderPoints(to, which === 'a' ? l.b : l.a);
        if (!ab) return 'same';
        set((s) => ({
          trends: withMarket(
            s.trends,
            market,
            mine.map((x) => (x.id === id ? { ...x, a: ab[0], b: ab[1] } : x)),
          ),
        }));
        return 'ok';
      },
      removeTrend: (market, id) =>
        set((s) => ({
          trends: withMarket(
            s.trends,
            market,
            (s.trends[market] ?? []).filter((l) => l.id !== id),
          ),
        })),
      // Deshacer nunca pasa del tope compartido (entretanto se pueden haber puesto líneas de la otra clase).
      restoreTrends: (market, trends) =>
        set((s) => ({
          trends: withMarket(
            s.trends,
            market,
            validTrends(trends, Math.max(0, MAX_LINES_PER_MARKET - (s.lines[market]?.length ?? 0))),
          ),
        })),
      move: (market, id, price) => {
        if (!Number.isFinite(price) || price <= 0) return;
        const mine = get().lines[market];
        if (!mine) return;
        set((s) => ({
          lines: withMarket(
            s.lines,
            market,
            mine.map((l) => (l.id === id ? { ...l, price } : l)),
          ),
        }));
      },
      remove: (market, id) =>
        set((s) => ({
          lines: withMarket(
            s.lines,
            market,
            (s.lines[market] ?? []).filter((l) => l.id !== id),
          ),
        })),
      clear: (market) =>
        set((s) => ({ lines: withMarket(s.lines, market, []), trends: withMarket(s.trends, market, []) })),
      restore: (market, lines) =>
        set((s) => ({
          lines: withMarket(
            s.lines,
            market,
            validLines(lines).slice(0, Math.max(0, MAX_LINES_PER_MARKET - (s.trends[market]?.length ?? 0))),
          ),
        })),
      setHinted: () => set({ hinted: true }),
      setTrendHinted: () => set({ trendHinted: true }),
    }),
    {
      name: 'cvt:drawings',
      // v2: líneas inclinadas (`trends`). Las de v1 se quedan tal cual (merge pone `trends` vacío).
      version: 2,
      // Al subir la versión, sin migrate zustand pasaría un estado vacío a merge y se perderían las líneas.
      migrate: (persisted) => persisted as DrawingsState,
      merge: (persisted, current) => ({ ...current, ...readSaved(persisted) }),
      partialize: (s) => ({ lines: s.lines, trends: s.trends, hinted: s.hinted, trendHinted: s.trendHinted }),
    },
  ),
);

export type DrawKind = 'h' | 'trend';
/** Dibujo elegido: de qué clase y cuál (los ids de las dos clases van en listas distintas). */
export type DrawSel = { kind: DrawKind; id: string } | null;

/** Estado de la pantalla (no se guarda): modo de colocar/mover y dibujo elegido. */
interface DrawUiState {
  /** 'place': el siguiente toque pone una línea; 'move': la elegida (o un extremo) va adonde se toque. */
  mode: 'place' | 'move' | null;
  /** Qué se pone con «Líneas» (se recuerda mientras la app esté abierta). */
  kind: DrawKind;
  selected: DrawSel;
  /** Inclinada a medio poner: el primer punto ya tocado. */
  draft: TrendPoint | null;
  /** Al mover una inclinada: qué extremo. */
  point: 'a' | 'b';
  setMode: (mode: DrawUiState['mode']) => void;
  setKind: (kind: DrawKind) => void;
  select: (sel: DrawSel) => void;
  setDraft: (draft: TrendPoint | null) => void;
  moveTrendPoint: (point: 'a' | 'b') => void;
}

export const useDrawUi = create<DrawUiState>((set) => ({
  mode: null,
  kind: 'h',
  selected: null,
  draft: null,
  point: 'a',
  setMode: (mode) => set(mode === 'place' ? { mode, selected: null, draft: null } : { mode, draft: null }),
  setKind: (kind) => set({ kind, draft: null }),
  select: (selected) => set({ selected, mode: null, draft: null }),
  setDraft: (draft) => set({ draft }),
  moveTrendPoint: (point) => set({ point, mode: 'move', draft: null }),
}));
