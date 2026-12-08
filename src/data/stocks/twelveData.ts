import type { MarketKind } from '../../core/market';
import { fxClosedEnd, fxTradingCandles } from '../../core/marketHours';
import { timeframeSeconds, type Candle, type Ticker24h, type Timeframe } from '../../core/types';
import { tdQuota, type Quota } from './quota';

/**
 * Twelve Data (acciones/ETF de EE. UU. y divisas). La clave es del usuario y SOLO se envía a este host.
 * Comprobado con curl: CORS abierto, errores con su código HTTP real y cuerpo {code, message, status:"error"},
 * velas en strings y de la más reciente a la más antigua, divisas sin volumen.
 */
export const TD_REST = 'https://api.twelvedata.com';

export const TD_INTERVAL: Record<Timeframe, string> = {
  '1m': '1min',
  '5m': '5min',
  '15m': '15min',
  '1h': '1h',
  '4h': '4h',
  '1d': '1day',
  '1w': '1week',
};

export type TdErrorKind = 'key' | 'minute' | 'day' | 'plan' | 'notfound' | 'network' | 'other';

export class TdError extends Error {
  constructor(
    readonly kind: TdErrorKind,
    message: string,
    /** Para 'minute'/'day': cuánto esperar (ms). */
    readonly waitMs = 0,
  ) {
    super(message);
    this.name = 'TdError';
  }
}

/** Mensaje en llano para la interfaz. */
export function tdErrorText(e: unknown): string {
  if (!(e instanceof TdError)) return 'No se pudieron cargar los datos.';
  switch (e.kind) {
    case 'key':
      return 'La clave de Twelve Data no es válida. Revisa en Ajustes que esté completa.';
    case 'minute':
      return 'Se han usado las consultas de este minuto. Se reintenta solo en unos segundos.';
    case 'day':
      return 'Se han acabado las consultas gratuitas de hoy. Vuelven a estar disponibles a medianoche (hora UTC).';
    case 'plan':
      return 'Este mercado no está incluido en el plan gratuito de Twelve Data.';
    case 'notfound':
      return 'Twelve Data no tiene datos de este mercado.';
    case 'network':
      return 'Sin conexión con Twelve Data.';
    default:
      return e.message || 'No se pudieron cargar los datos.';
  }
}

export function classifyTdError(code: number, message: string): TdErrorKind {
  const m = message.toLowerCase();
  if (code === 401) return 'key';
  if (code === 429) return /day|daily/.test(m) ? 'day' : 'minute';
  if (/upgrade|exclusively|plan|grow|pro\b|venture|enterprise/.test(m) && (code === 403 || code === 400 || code === 404)) return 'plan';
  if (code === 404 || /not found|invalid symbol|symbol .* not/.test(m)) return 'notfound';
  return 'other';
}

interface TdValue {
  datetime: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
}

interface TdSeriesJson {
  meta?: { symbol?: string; currency?: string; currency_base?: string; currency_quote?: string; exchange?: string; type?: string };
  values?: TdValue[];
  status?: string;
}

const decimals = (s: string) => {
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.replace(/0+$/, '').length - i - 1;
};

/** "2026-12-01 20:30:00" o "2026-12-01" (pedido con timezone=UTC) → segundos UTC. */
export function tdTime(datetime: string): number {
  const iso = datetime.length <= 10 ? `${datetime}T00:00:00Z` : `${datetime.replace(' ', 'T')}Z`;
  return Math.floor(Date.parse(iso) / 1000);
}

export interface TdSeries {
  candles: Candle[];
  /** Decimales a mostrar, deducidos de los propios precios (Twelve Data no los da). */
  precision: number;
  hasVolume: boolean;
  currency: string | null;
  exchange: string | null;
  type: string | null;
}

/**
 * Decimales a mostrar. NO se deducen del texto en bolsa: Twelve Data manda restos de coma flotante
 * ("350.89999", "256.089996") y salían precios como "345,31000000".
 *  - Acciones/fondos: 2 decimales (4 si cotiza por debajo de 1 $).
 *  - Divisas: los que traiga el precio, entre 2 y 5 (3 como mucho si el precio es alto, p. ej. USD/JPY).
 */
export function tdPrecision(kind: MarketKind, price: number, fxDecimals: number): number {
  if (kind !== 'fx') return price > 0 && price < 1 ? 4 : 2;
  const max = price >= 20 ? 3 : 5;
  return Math.max(2, Math.min(fxDecimals || max, max));
}

export function parseTdSeries(json: TdSeriesJson, kind: MarketKind): TdSeries {
  const values = Array.isArray(json.values) ? json.values : [];
  let fxDecimals = 0;
  let hasVolume = false;
  const out: Candle[] = [];
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    const time = tdTime(v.datetime);
    if (!Number.isFinite(time)) continue;
    if (out.length && time <= out[out.length - 1].time) continue; // orden estricto
    if (kind === 'fx') for (const s of [v.open, v.high, v.low, v.close]) fxDecimals = Math.max(fxDecimals, decimals(s));
    const volume = v.volume !== undefined ? +v.volume : 0;
    if (v.volume !== undefined) hasVolume = true;
    out.push({ time, open: +v.open, high: +v.high, low: +v.low, close: +v.close, volume: Number.isFinite(volume) ? volume : 0 });
  }
  const m = json.meta ?? {};
  return {
    candles: out,
    precision: tdPrecision(kind, out[out.length - 1]?.close ?? 0, fxDecimals),
    hasVolume,
    currency: m.currency ?? null,
    exchange: m.exchange ?? null,
    type: m.type ?? null,
  };
}

/** GET a Twelve Data con la clave del usuario, contando la consulta. */
async function tdGet<T>(path: string, params: Record<string, string>, key: string, signal?: AbortSignal, quota: Quota = tdQuota): Promise<T> {
  const c = quota.check();
  if (!c.ok) throw new TdError(c.reason, c.reason === 'day' ? 'Límite diario' : 'Límite por minuto', c.waitMs);
  // Se reserva ANTES del fetch: con dos peticiones a la vez (cambiar rápido de valor) las dos verían hueco
  // y llegaría el 429 del servidor.
  const spentAt = quota.spend();
  const qs = new URLSearchParams({ ...params, apikey: key });
  let res: Response;
  try {
    res = await fetch(`${TD_REST}${path}?${qs}`, { signal, referrerPolicy: 'no-referrer' });
  } catch (e) {
    // Cancelada: pudo llegar al servidor, se deja contada (mejor quedarse corto que pasarse).
    if (signal?.aborted) throw e;
    // No llegó al servidor: no cuenta como consulta.
    quota.refund(spentAt);
    throw new TdError('network', 'Sin conexión');
  }
  let json: { status?: string; code?: number; message?: string } & T;
  try {
    json = (await res.json()) as typeof json;
  } catch {
    throw new TdError('other', `Respuesta no válida (HTTP ${res.status})`);
  }
  if (!res.ok || json.status === 'error') {
    const code = json.code ?? res.status;
    const kind = classifyTdError(code, json.message ?? '');
    if (kind === 'minute' || kind === 'day') quota.serverLimit(kind);
    throw new TdError(kind, json.message ?? `HTTP ${code}`, kind === 'minute' ? 60_000 : 0);
  }
  return json;
}

/**
 * "No data is available on the specified dates…" (código 400) o, antes de la primera vela de la
 * historia, 404 "Data not found".
 */
export function isNoDataError(e: unknown): boolean {
  return e instanceof TdError && /no data is available|^data not found$/i.test(e.message.trim());
}

/**
 * Divisas: si el tramo pedido acaba con el mercado cerrado, se pide hasta el último cierre. Si no, en
 * 1 m un fin de semana (unas 2.880 velas) se come la petición entera y, quitadas las velas cerradas,
 * no queda nada. Devuelve el `endDate` (s) a usar.
 */
export function fxEndDate(opts: { startDate?: number; endDate?: number }, nowSec: number): number | undefined {
  const end = opts.endDate ?? nowSec;
  const close = fxClosedEnd(end * 1000);
  if (close === null) return opts.endDate;
  const closeSec = Math.floor(close / 1000);
  // Si lo pedido empieza después del cierre, no hay nada abierto que traer: se deja como estaba.
  if (opts.startDate !== undefined && opts.startDate >= closeSec) return opts.endDate;
  return closeSec;
}

export async function fetchTdSeries(
  key: string,
  symbol: string,
  kind: MarketKind,
  tf: Timeframe,
  opts: { outputsize: number; startDate?: number; endDate?: number; signal?: AbortSignal },
): Promise<TdSeries> {
  const params: Record<string, string> = {
    symbol,
    interval: TD_INTERVAL[tf],
    outputsize: String(opts.outputsize),
    timezone: 'UTC',
  };
  const endDate = kind === 'fx' ? fxEndDate(opts, Math.floor(Date.now() / 1000)) : opts.endDate;
  if (endDate !== undefined) params.end_date = new Date(endDate * 1000).toISOString().slice(0, 19).replace('T', ' ');
  if (opts.startDate !== undefined) params.start_date = new Date(opts.startDate * 1000).toISOString().slice(0, 19).replace('T', ' ');
  let json: TdSeriesJson;
  try {
    json = await tdGet<TdSeriesJson>('/time_series', params, key, opts.signal);
  } catch (e) {
    // Desde una fecha sin velas todavía (p. ej. la caché guardó una vela abierta con el precio al
    // segundo que Twelve Data aún no tiene), Twelve Data responde con error, no con lista vacía.
    if ((opts.startDate !== undefined || opts.endDate !== undefined) && isNoDataError(e)) return { candles: [], precision: tdPrecision(kind, 0, 0), hasVolume: false, currency: null, exchange: null, type: null };
    throw e;
  }
  const s = parseTdSeries(json, kind);
  // Divisas: fuera las velas con el mercado cerrado (Twelve Data las da también en fin de semana).
  return kind === 'fx' ? { ...s, candles: fxTradingCandles(s.candles, timeframeSeconds(tf)) } : s;
}

interface TdQuoteJson {
  close?: string;
  open?: string;
  high?: string;
  low?: string;
  previous_close?: string;
  volume?: string;
}

/**
 * Resumen de HOY (1 consulta). En bolsa el cambio se mide frente al cierre de ayer,
 * así que `open` del Ticker24h es `previous_close`.
 */
export function parseTdQuote(q: TdQuoteJson): Ticker24h | null {
  const last = Number(q.close);
  const prev = Number(q.previous_close);
  if (!Number.isFinite(last) || !Number.isFinite(prev) || !prev) return null;
  const t: Ticker24h = { last, open: prev, high: Number(q.high) || last, low: Number(q.low) || last };
  if (q.volume !== undefined && Number.isFinite(+q.volume)) t.volume = +q.volume;
  return t;
}

export async function fetchTdQuote(key: string, symbol: string, signal?: AbortSignal): Promise<Ticker24h | null> {
  return parseTdQuote(await tdGet<TdQuoteJson>('/quote', { symbol }, key, signal));
}

/** Comprueba una clave sin gastar consultas del día (`/api_usage`). */
export async function testTdKey(key: string, signal?: AbortSignal): Promise<{ plan: string }> {
  let res: Response;
  try {
    res = await fetch(`${TD_REST}/api_usage?${new URLSearchParams({ apikey: key })}`, { signal, referrerPolicy: 'no-referrer' });
  } catch {
    throw new TdError('network', 'Sin conexión');
  }
  const json = (await res.json().catch(() => ({}))) as { status?: string; code?: number; message?: string; plan_category?: string };
  if (!res.ok || json.status === 'error') throw new TdError(classifyTdError(json.code ?? res.status, json.message ?? ''), json.message ?? '');
  return { plan: json.plan_category ?? 'basic' };
}

// ---------- Búsqueda (no necesita clave ni gasta consultas) ----------

export interface TdSearchRow {
  symbol: string;
  instrument_name: string;
  exchange: string;
  mic_code?: string;
  instrument_type: string;
  country: string;
  currency: string;
}

export interface StockResult {
  kind: 'us' | 'fx';
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  /** "Acción", "Fondo cotizado (ETF)", "Divisa". */
  typeLabel: string;
}

const US_EXCHANGES = new Set(['NASDAQ', 'NYSE', 'NYSE ARCA', 'NYSE MKT', 'NYSE AMERICAN', 'AMEX', 'BATS', 'CBOE']);

/** Separa lo que se puede ver con el plan gratuito (EE. UU. y divisas) del resto. Cripto se omite (ya está Binance). */
export function splitSearchResults(rows: TdSearchRow[]): { usable: StockResult[]; otherMarkets: number } {
  const usable: StockResult[] = [];
  const seen = new Set<string>();
  let otherMarkets = 0;
  for (const r of rows) {
    const t = r.instrument_type ?? '';
    if (t === 'Digital Currency') continue;
    let res: StockResult | null = null;
    if (t === 'Physical Currency' && /^[A-Z]{3}\/[A-Z]{3}$/.test(r.symbol)) {
      res = { kind: 'fx', symbol: r.symbol, name: r.instrument_name, exchange: 'Divisas', currency: r.currency, typeLabel: 'Divisa' };
    } else if (r.country === 'United States' && US_EXCHANGES.has((r.exchange ?? '').toUpperCase()) && /^[A-Z0-9.]{1,14}$/.test(r.symbol)) {
      const etf = /etf|fund/i.test(t);
      res = { kind: 'us', symbol: r.symbol, name: r.instrument_name, exchange: r.exchange, currency: r.currency, typeLabel: etf ? 'Fondo cotizado (ETF)' : 'Acción' };
    }
    if (!res) {
      otherMarkets++;
      continue;
    }
    const id = `${res.kind}:${res.symbol}`;
    if (seen.has(id)) continue;
    seen.add(id);
    usable.push(res);
  }
  return { usable, otherMarkets };
}

export async function searchTd(query: string, signal?: AbortSignal): Promise<{ usable: StockResult[]; otherMarkets: number }> {
  const res = await fetch(`${TD_REST}/symbol_search?${new URLSearchParams({ symbol: query, outputsize: '30' })}`, {
    signal,
    referrerPolicy: 'no-referrer',
  });
  if (!res.ok) throw new TdError('other', `HTTP ${res.status}`);
  const json = (await res.json()) as { data?: TdSearchRow[] };
  return splitSearchResults(json.data ?? []);
}
