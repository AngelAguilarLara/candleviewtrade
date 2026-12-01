import type { Candle, SymbolMeta, Timeframe, Ticker24h } from '../../core/types';
import type { BinanceHost } from './hosts';
import { parseRestKline, parseSymbolMeta, type RestKline } from './mapping';

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  return (await res.json()) as T;
}

export async function fetchKlines(
  host: BinanceHost,
  symbol: string,
  tf: Timeframe,
  opts: { limit?: number; endTime?: number; signal?: AbortSignal } = {},
): Promise<Candle[]> {
  const params = new URLSearchParams({ symbol, interval: tf, limit: String(opts.limit ?? 1000) });
  if (opts.endTime) params.set('endTime', String(opts.endTime));
  const rows = await getJson<RestKline[]>(`${host.rest}/api/v3/klines?${params}`, opts.signal);
  return rows.map(parseRestKline);
}

export async function fetchSymbolMeta(host: BinanceHost, symbol: string, signal?: AbortSignal): Promise<SymbolMeta> {
  const data = await getJson<{ symbols: Parameters<typeof parseSymbolMeta>[0][] }>(
    `${host.rest}/api/v3/exchangeInfo?symbol=${encodeURIComponent(symbol)}`,
    signal,
  );
  const s = data.symbols[0];
  if (!s) throw new Error(`Símbolo no disponible: ${symbol}`);
  return parseSymbolMeta(s);
}

export async function fetchTicker24h(host: BinanceHost, symbol: string, signal?: AbortSignal): Promise<Ticker24h> {
  const t = await getJson<{ lastPrice: string; openPrice: string; highPrice: string; lowPrice: string; quoteVolume: string }>(
    `${host.rest}/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol)}`,
    signal,
  );
  return { last: +t.lastPrice, open: +t.openPrice, high: +t.highPrice, low: +t.lowPrice, quoteVolume: +t.quoteVolume };
}
