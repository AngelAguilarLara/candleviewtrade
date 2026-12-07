import type { Ticker24h } from './types';

/**
 * Mapa del día de cripto: las criptomonedas con más actividad en 24 h y cuánto han subido o bajado.
 * Lógica pura (sin red ni React).
 */
export interface HeatTile {
  /** Símbolo de Binance ("BTCUSDT"). */
  symbol: string;
  /** Moneda ("BTC"). */
  base: string;
  /** Cambio en 24 h (0.012 = +1,2 %). */
  pct: number;
  last: number;
  /** Volumen 24 h en USDT. */
  volume: number;
  /** Intensidad del color: -3 (baja mucho) … 3 (sube mucho); 0 casi sin cambios. */
  level: HeatLevel;
}

export type HeatLevel = -3 | -2 | -1 | 0 | 1 | 2 | 3;

/** Monedas que intentan valer siempre lo mismo (dólares digitales, euro…): no "se mueven", no van en el mapa. */
const STABLE = new Set(['USDC', 'FDUSD', 'TUSD', 'DAI', 'USDP', 'BUSD', 'EUR', 'EURI', 'AEUR', 'USDE', 'PYUSD', 'XUSD', 'USD1', 'BFUSD', 'RLUSD']);
/**
 * Acciones y fondos "tokenizados" de Binance (NVDAB = Nvidia, MSTRB, SOXLB…): no son cripto. Se reconocen por
 * acabar en B con 5 letras o más (ninguna cripto conocida de ese tamaño acaba así).
 */
const TOKENIZED_STOCK = /^[A-Z]{4,}B$/;
/** Productos apalancados antiguos (BTCUPUSDT…): no son la moneda. */
const LEVERAGED = /(UP|DOWN|BULL|BEAR)$/;

/**
 * Dólares digitales nuevos que aún no están en la lista: valen ~1 dólar y en todo el día apenas se han movido
 * (máximo y mínimo a menos de un 1 % de distancia).
 */
function looksStable(t: Ticker24h): boolean {
  return Math.abs(t.last - 1) < 0.02 && t.high > 0 && (t.high - t.low) / t.last < 0.01;
}

/** Cortes de color (cambio en 24 h, en tanto por uno). */
export const HEAT_CUTS = [0.005, 0.02, 0.05] as const;

export function heatLevel(pct: number): HeatLevel {
  const a = Math.abs(pct);
  const step = a >= HEAT_CUTS[2] ? 3 : a >= HEAT_CUTS[1] ? 2 : a >= HEAT_CUTS[0] ? 1 : 0;
  return (pct < 0 ? -step : step) as HeatLevel;
}

/** Las `count` monedas en USDT con más volumen, ordenadas de más a menos actividad. */
export function heatmapTiles(tickers: ReadonlyMap<string, Ticker24h>, count = 30): HeatTile[] {
  const tiles: HeatTile[] = [];
  for (const [symbol, t] of tickers) {
    if (!symbol.endsWith('USDT')) continue;
    const base = symbol.slice(0, -4);
    if (!base || STABLE.has(base) || LEVERAGED.test(base) || TOKENIZED_STOCK.test(base)) continue;
    const volume = t.quoteVolume ?? 0;
    if (!(t.open > 0) || !(t.last > 0) || !(volume > 0)) continue;
    if (looksStable(t)) continue;
    const pct = t.last / t.open - 1;
    tiles.push({ symbol, base, pct, last: t.last, volume, level: heatLevel(pct) });
  }
  tiles.sort((a, b) => b.volume - a.volume);
  return tiles.slice(0, count);
}

/** Resumen en una frase: cuántas suben y cuántas bajan. */
export function heatSummary(tiles: readonly HeatTile[]): { up: number; down: number; flat: number } {
  let up = 0;
  let down = 0;
  for (const t of tiles) {
    if (t.level > 0) up++;
    else if (t.level < 0) down++;
  }
  return { up, down, flat: tiles.length - up - down };
}
