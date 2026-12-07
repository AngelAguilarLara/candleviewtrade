import { COMPARE_PERIODS, type ComparePeriod } from '../core/compare';
import type { Candle } from '../core/types';
import { resolveBinanceHost } from './binance/hosts';
import { fetchKlines } from './binance/rest';

/** Velas de un mercado de Binance para "Comparar" (peso 2 por petición; sin caché: se pide al abrir). */
export async function loadCompareCandles(symbol: string, period: ComparePeriod, signal?: AbortSignal): Promise<Candle[]> {
  const p = COMPARE_PERIODS.find((x) => x.id === period)!;
  const host = await resolveBinanceHost();
  return fetchKlines(host, symbol, p.tf, { limit: p.limit, signal });
}
