/** Colores del gráfico leídos de los tokens CSS (única fuente de verdad: styles/tokens.css). */
export interface ChartColors {
  bg: string;
  text: string;
  textMuted: string;
  grid: string;
  border: string;
  up: string;
  down: string;
  upMuted: string;
  downMuted: string;
  crosshair: string;
  accent: string;
  accentFill: string;
  sma: string;
  ema: string;
  bb: string;
  rsi: string;
  macd: string;
  signal: string;
  guide: string;
  /** Líneas del usuario (techo/suelo); la elegida va en accent2. */
  draw: string;
  accent2: string;
}

export function readChartColors(el: Element = document.documentElement): ChartColors {
  const cs = getComputedStyle(el);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    bg: v('--bg'),
    text: v('--text'),
    textMuted: v('--text-muted'),
    grid: v('--grid'),
    border: v('--border'),
    up: v('--up'),
    down: v('--down'),
    upMuted: v('--up-muted'),
    downMuted: v('--down-muted'),
    crosshair: v('--crosshair'),
    accent: v('--accent'),
    accentFill: v('--accent-fill'),
    sma: v('--ind-sma'),
    ema: v('--ind-ema'),
    bb: v('--ind-bb'),
    rsi: v('--ind-rsi'),
    macd: v('--ind-macd'),
    signal: v('--ind-signal'),
    guide: v('--ind-guide'),
    draw: v('--draw'),
    accent2: v('--accent-2'),
  };
}
