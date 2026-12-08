/** Vela OHLCV. `time` en segundos UTC (apertura de la vela). */
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** Relleno provisional (sin operaciones) a la espera de que la fuente traiga la vela de verdad. */
  provisional?: true;
}

/** Velas por página de histórico hacia atrás. El principio del listado es una página vacía (en divisas llegan menos: sin fines de semana). */
export const OLDER_PAGE = 1000;

export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';

/** `label`: el chip (corto); `long`: en palabras ("1 minuto"), para lectores de pantalla y textos. */
export const TIMEFRAMES: { id: Timeframe; label: string; long: string; seconds: number }[] = [
  { id: '1m', label: '1m', long: '1 minuto', seconds: 60 },
  { id: '5m', label: '5m', long: '5 minutos', seconds: 300 },
  { id: '15m', label: '15m', long: '15 minutos', seconds: 900 },
  { id: '1h', label: '1h', long: '1 hora', seconds: 3600 },
  { id: '4h', label: '4h', long: '4 horas', seconds: 14400 },
  { id: '1d', label: '1D', long: '1 día', seconds: 86400 },
  // "1S" se confundía con "1 segundo".
  { id: '1w', label: '1 sem', long: '1 semana', seconds: 604800 },
];

/** "1 minuto", "1 semana"… */
export function timeframeText(tf: Timeframe): string {
  return TIMEFRAMES.find((t) => t.id === tf)!.long;
}

export function timeframeSeconds(tf: Timeframe): number {
  return TIMEFRAMES.find((t) => t.id === tf)!.seconds;
}

/** Velas diarias o mayores: se muestran en UTC para no desplazar el día. */
export function isDailyOrMore(tf: Timeframe): boolean {
  return timeframeSeconds(tf) >= 86400;
}

/** Resumen de 24 h del símbolo. */
export interface Ticker24h {
  last: number;
  open: number;
  high: number;
  low: number;
  /** Volumen en la moneda de cotización (no lo hay en bolsa/divisas). */
  quoteVolume?: number;
  /** Solo con el ticker completo (REST FULL o `@ticker`): volumen en la moneda base. */
  volume?: number;
  /** Precio medio ponderado por volumen de las últimas 24 h. */
  vwap?: number;
  /** Número de operaciones en 24 h. */
  count?: number;
  /** Fin de la ventana de 24 h (ms): para descartar una foto REST más vieja que la del WS. */
  closeTime?: number;
}

/**
 * - live: precio al momento (WebSocket). NUNCA con datos que se consultan cada cierto tiempo.
 * - delayed: se consulta cada cierto tiempo (bolsa/divisas con el plan gratuito).
 * - closed: el mercado está cerrado (se muestra el último cierre).
 * - paused: no se consulta para ahorrar consultas del día.
 */
/** `unavailable`: el mercado no existe en la fuente (p. ej. retirado); no se reintenta. */
export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline' | 'delayed' | 'closed' | 'paused' | 'unavailable';

export interface SymbolMeta {
  symbol: string; // p. ej. BTCUSDT
  base: string; // BTC
  quote: string; // USDT
  precision: number; // decimales del precio
  minMove: number; // tickSize
  /** false en divisas (sin volumen): se oculta la serie de volumen. Por defecto, true. */
  hasVolume?: boolean;
}
