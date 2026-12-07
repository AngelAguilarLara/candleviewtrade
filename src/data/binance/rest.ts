import type { Candle, SymbolMeta, Timeframe, Ticker24h } from '../../core/types';
import type { BinanceHost } from './hosts';
import { parseRestKline, parseRestTicker, parseSymbolMeta, type RestKline, type RestTicker } from './mapping';

/** Respuesta de error de Binance (HTTP no 2xx), con su código y la espera pedida si la hay. */
export class BinanceHttpError extends Error {
  constructor(
    readonly status: number,
    /** Código de Binance (p. ej. -1121 = símbolo no válido), si vino en el cuerpo. */
    readonly code: number | null,
    /** Segundos que pide esperar (`Retry-After`, en 429/418). */
    readonly retryAfter: number | null,
    msg: string,
  ) {
    super(msg);
    this.name = 'BinanceHttpError';
  }
  /** El mercado no existe (retirado o mal escrito): reintentar no sirve. */
  get badSymbol(): boolean {
    return this.code === -1121 || (this.status === 400 && /invalid symbol/i.test(this.message));
  }
  /** Límite de peticiones (429) o bloqueo temporal por pasarse (418). */
  get rateLimited(): boolean {
    return this.status === 429 || this.status === 418;
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let code: number | null = null;
    let msg = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { code?: unknown; msg?: unknown };
      if (typeof body.code === 'number') code = body.code;
      if (typeof body.msg === 'string') msg = body.msg;
    } catch {
      // Cuerpo vacío o no JSON: basta con el estado.
    }
    const ra = Number(res.headers.get('Retry-After'));
    throw new BinanceHttpError(res.status, code, Number.isFinite(ra) && ra > 0 ? ra : null, msg);
  }
  return (await res.json()) as T;
}

export async function fetchKlines(
  host: BinanceHost,
  symbol: string,
  tf: Timeframe,
  opts: { limit?: number; startTime?: number; endTime?: number; signal?: AbortSignal } = {},
): Promise<Candle[]> {
  const params = new URLSearchParams({ symbol, interval: tf, limit: String(opts.limit ?? 1000) });
  if (opts.startTime !== undefined) params.set('startTime', String(opts.startTime));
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

/** Ticker 24 h completo (precio medio ponderado, volumen base, nº de operaciones). Peso 2. */
export async function fetchTicker24h(host: BinanceHost, symbol: string, signal?: AbortSignal): Promise<Ticker24h> {
  const t = await getJson<RestTicker>(`${host.rest}/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol)}`, signal);
  return parseRestTicker(t);
}

/** Fila de `ticker/24hr?type=MINI`. */
interface MiniTickerRow {
  symbol: string;
  lastPrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

function miniToTicker(t: MiniTickerRow): Ticker24h {
  return { last: +t.lastPrice, open: +t.openPrice, high: +t.highPrice, low: +t.lowPrice, quoteVolume: +t.quoteVolume };
}

/** Tickers 24 h de varios símbolos, en lotes de 20 (peso 2 por lote). Los símbolos inválidos se omiten. */
export async function fetchTickers(
  host: BinanceHost,
  symbols: readonly string[],
  signal?: AbortSignal,
): Promise<Map<string, Ticker24h>> {
  const out = new Map<string, Ticker24h>();
  const chunks: string[][] = [];
  for (let i = 0; i < symbols.length; i += 20) chunks.push(symbols.slice(i, i + 20));
  await Promise.all(
    chunks.map(async (chunk) => {
      const q = encodeURIComponent(JSON.stringify(chunk));
      try {
        const rows = await getJson<MiniTickerRow[]>(`${host.rest}/api/v3/ticker/24hr?type=MINI&symbols=${q}`, signal);
        for (const r of rows) out.set(r.symbol, miniToTicker(r));
      } catch (err) {
        // Un símbolo inválido hace fallar todo el lote (HTTP 400): se reintenta de uno en uno.
        if (signal?.aborted) throw err;
        await Promise.all(
          chunk.map(async (s) => {
            try {
              out.set(s, await fetchTicker24h(host, s, signal));
            } catch {
              /* símbolo no disponible en este host */
            }
          }),
        );
      }
    }),
  );
  return out;
}

/** Ticker 24 h de TODO el mercado (precio, apertura, volumen). Peso 80: usar con caché. */
export async function fetchAllTickers(host: BinanceHost, signal?: AbortSignal): Promise<Map<string, Ticker24h>> {
  const rows = await getJson<MiniTickerRow[]>(`${host.rest}/api/v3/ticker/24hr?type=MINI`, signal);
  return new Map(rows.map((r) => [r.symbol, miniToTicker(r)]));
}

/** Volumen 24 h (en la moneda de cotización) de todo el mercado. Peso 80: usar con caché. */
export async function fetchMarketVolumes(host: BinanceHost, signal?: AbortSignal): Promise<Map<string, number>> {
  const rows = await getJson<MiniTickerRow[]>(`${host.rest}/api/v3/ticker/24hr?type=MINI`, signal);
  return new Map(rows.map((r) => [r.symbol, +r.quoteVolume]));
}

/** Cierres de las últimas 24 h en velas de 1 h (sparkline). Peso 2. */
export async function fetchSparkline(host: BinanceHost, symbol: string, signal?: AbortSignal): Promise<number[]> {
  const candles = await fetchKlines(host, symbol, '1h', { limit: 24, signal });
  return candles.map((c) => c.close);
}

/**
 * Precio de apertura de hace 7 días (ventana deslizante de Binance, `ticker?windowSize=7d&type=MINI`).
 * Peso 4. Para el "cambio en 7 días" del panel.
 */
export async function fetchOpen7d(host: BinanceHost, symbol: string, signal?: AbortSignal): Promise<number> {
  const params = new URLSearchParams({ symbol, windowSize: '7d', type: 'MINI' });
  const t = await getJson<{ openPrice: string }>(`${host.rest}/api/v3/ticker?${params}`, signal);
  const open = +t.openPrice;
  if (!(open > 0)) throw new Error('Sin precio de hace 7 días');
  return open;
}
