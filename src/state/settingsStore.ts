import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePref = 'system' | 'dark' | 'light';
/** Colores de subida/bajada. `azul-naranja` (deutan/protan) y `turquesa-magenta` (tritan) para daltonismo. */
export type Palette = 'verde-rojo' | 'azul-naranja' | 'turquesa-magenta';
export type ChartType = 'candles' | 'hollow' | 'bars' | 'heikin' | 'line' | 'area';
export type IndicatorId = 'volume' | 'sma' | 'ema' | 'bb' | 'rsi' | 'macd';

export const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'candles', label: 'Velas' },
  { id: 'hollow', label: 'Velas huecas' },
  { id: 'heikin', label: 'Heikin-Ashi' },
  { id: 'bars', label: 'Barras' },
  { id: 'line', label: 'Línea' },
  { id: 'area', label: 'Área' },
];

export const INDICATORS: { id: IndicatorId; label: string; short: string; pane: 'main' | 'sub' }[] = [
  { id: 'volume', label: 'Volumen', short: 'Vol', pane: 'main' },
  { id: 'ema', label: 'Media rápida (20 velas)', short: 'Media 20', pane: 'main' },
  { id: 'sma', label: 'Media lenta (50 velas)', short: 'Media 50', pane: 'main' },
  { id: 'bb', label: 'Bandas de Bollinger', short: 'Bollinger', pane: 'main' },
  { id: 'rsi', label: 'RSI (fuerza del movimiento)', short: 'RSI', pane: 'sub' },
  { id: 'macd', label: 'MACD (impulso)', short: 'MACD', pane: 'sub' },
];

export const PALETTES: { id: Palette; label: string; hint: string }[] = [
  { id: 'verde-rojo', label: 'Verde y rojo', hint: 'Clásica' },
  { id: 'azul-naranja', label: 'Azul y naranja', hint: 'Daltonismo rojo-verde' },
  { id: 'turquesa-magenta', label: 'Turquesa y magenta', hint: 'Daltonismo azul-amarillo' },
];

interface SettingsState {
  theme: ThemePref;
  palette: Palette;
  chartType: ChartType;
  indicators: Record<IndicatorId, boolean>;
  flashes: boolean;
  /** Panel derecho de estadísticas en escritorio ancho. */
  statsPanel: boolean;
  /** Ya se leyó la explicación de la lectura de indicadores (se muestra una sola vez). */
  readingIntroSeen: boolean;
  /** Ya se aceptó el aviso "toca lo subrayado para saber qué es". */
  helpHintSeen: boolean;
  /** Ya se cerró la tarjeta de bienvenida del primer uso. */
  welcomeSeen: boolean;
  /** Micro-lecciones terminadas (ids). */
  lessonsDone: string[];
  markLessonDone: (id: string) => void;
  setWelcomeSeen: (v: boolean) => void;
  setHelpHintSeen: (v: boolean) => void;
  setReadingIntroSeen: (v: boolean) => void;
  setTheme: (t: ThemePref) => void;
  setPalette: (p: Palette) => void;
  setChartType: (c: ChartType) => void;
  toggleIndicator: (id: IndicatorId) => void;
  setFlashes: (v: boolean) => void;
  setStatsPanel: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      palette: 'verde-rojo',
      chartType: 'candles',
      indicators: { volume: true, sma: false, ema: false, bb: false, rsi: false, macd: false },
      flashes: true,
      statsPanel: true,
      readingIntroSeen: false,
      helpHintSeen: false,
      welcomeSeen: false,
      lessonsDone: [],
      markLessonDone: (id) => set((s) => (s.lessonsDone.includes(id) ? {} : { lessonsDone: [...s.lessonsDone, id] })),
      setWelcomeSeen: (welcomeSeen) => set({ welcomeSeen }),
      setHelpHintSeen: (helpHintSeen) => set({ helpHintSeen }),
      setReadingIntroSeen: (readingIntroSeen) => set({ readingIntroSeen }),
      setTheme: (theme) => set({ theme }),
      setPalette: (palette) => set({ palette }),
      setChartType: (chartType) => set({ chartType }),
      toggleIndicator: (id) => set((s) => ({ indicators: { ...s.indicators, [id]: !s.indicators[id] } })),
      setFlashes: (flashes) => set({ flashes }),
      setStatsPanel: (statsPanel) => set({ statsPanel }),
    }),
    {
      name: 'cvt:settings',
      version: 1,
      partialize: ({ theme, palette, chartType, indicators, flashes, statsPanel, readingIntroSeen, helpHintSeen, welcomeSeen, lessonsDone }) => ({
        lessonsDone,
        helpHintSeen,
        welcomeSeen,
        theme,
        palette,
        chartType,
        indicators,
        flashes,
        statsPanel,
        readingIntroSeen,
      }),
      // Indicadores nuevos en versiones futuras: rellenar con los valores por defecto.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SettingsState>;
        // Valores desconocidos (versión futura o almacenamiento manipulado) → por defecto.
        const chartType = CHART_TYPES.some((t) => t.id === p.chartType) ? p.chartType! : current.chartType;
        const palette = PALETTES.some((x) => x.id === p.palette) ? p.palette! : current.palette;
        const theme = p.theme === 'dark' || p.theme === 'light' || p.theme === 'system' ? p.theme : current.theme;
        return {
          ...current,
          ...p,
          chartType,
          palette,
          theme,
          indicators: { ...current.indicators, ...(p.indicators ?? {}) },
          lessonsDone: Array.isArray(p.lessonsDone) ? p.lessonsDone.filter((x): x is string => typeof x === 'string') : [],
        };
      },
    },
  ),
);
