import type { Candle, SymbolMeta, Ticker24h } from '../../core/types';
import { precisionFromTickSize } from '../../core/format/price';

/** Fila de /api/v3/klines: [openTime, open, high, low, close, volume, closeTime, ...] */
export type RestKline = [number, string, string, string, string, string, ...unknown[]];

export function parseRestKline(k: RestKline): Candle {
  return {
    time: Math.floor(k[0] / 1000),
    open: +k[1],
    high: +k[2],
    low: +k[3],
    close: +k[4],
    volume: +k[5],
  };
}

export interface WsKline {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  v: string;
  x: boolean;
}

export function parseWsKline(k: WsKline): Candle {
  return { time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v };
}

export interface WsMiniTicker {
  c: string;
  o: string;
  h: string;
  l: string;
  q: string;
  /** Volumen en la moneda base. */
  v?: string;
}

export function parseMiniTicker(m: WsMiniTicker): Ticker24h {
  const t: Ticker24h = { last: +m.c, open: +m.o, high: +m.h, low: +m.l, quoteVolume: +m.q };
  if (m.v !== undefined) t.volume = +m.v;
  return t;
}

/** Evento `24hrTicker` de `<sym>@ticker` (1 por segundo). */
export interface WsTicker extends WsMiniTicker {
  v: string;
  w: string;
  n: number;
  C: number;
}

export function parseTicker(t: WsTicker): Ticker24h {
  return {
    last: +t.c,
    open: +t.o,
    high: +t.h,
    low: +t.l,
    quoteVolume: +t.q,
    volume: +t.v,
    vwap: +t.w,
    count: t.n,
    closeTime: t.C,
  };
}

/** Respuesta de `/api/v3/ticker/24hr?symbol=` (FULL). */
export interface RestTicker {
  lastPrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
  volume?: string;
  weightedAvgPrice?: string;
  count?: number;
  closeTime?: number;
}

export function parseRestTicker(t: RestTicker): Ticker24h {
  const out: Ticker24h = { last: +t.lastPrice, open: +t.openPrice, high: +t.highPrice, low: +t.lowPrice, quoteVolume: +t.quoteVolume };
  if (t.volume !== undefined) out.volume = +t.volume;
  if (t.weightedAvgPrice !== undefined) out.vwap = +t.weightedAvgPrice;
  if (t.count !== undefined) out.count = t.count;
  if (t.closeTime !== undefined) out.closeTime = t.closeTime;
  return out;
}

/**
 * Fusiona una operación (aggTrade) en la vela actual.
 * Solo actualiza si la operación cae dentro de la vela; las velas nuevas
 * las crea el stream de klines (así las semanales, que empiezan en lunes, son correctas).
 * Devuelve null si la operación no pertenece a la vela.
 */
export function mergeTrade(
  candle: Candle,
  price: number,
  qty: number,
  tradeTimeMs: number,
  intervalSeconds: number,
): Candle | null {
  const t = tradeTimeMs / 1000;
  if (t < candle.time || t >= candle.time + intervalSeconds) return null;
  return {
    ...candle,
    high: Math.max(candle.high, price),
    low: Math.min(candle.low, price),
    close: price,
    volume: candle.volume + qty,
  };
}

interface ExchangeInfoSymbol {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  filters: { filterType: string; tickSize?: string }[];
}

export function parseSymbolMeta(s: ExchangeInfoSymbol): SymbolMeta {
  const tick = s.filters.find((f) => f.filterType === 'PRICE_FILTER')?.tickSize ?? '0.01';
  return {
    symbol: s.symbol,
    base: s.baseAsset,
    quote: s.quoteAsset,
    precision: precisionFromTickSize(tick),
    minMove: +tick,
  };
}
