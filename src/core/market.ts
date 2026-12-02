/**
 * Mercados: el prefijo del id dice QUÉ es (no qué proveedor lo sirve), así que cambiar
 * de proveedor no rompe favoritos ni cachés.
 *   BINANCE:BTCUSDT  cripto (24/7)
 *   US:AAPL          acciones y fondos cotizados (ETF) de EE. UU. (horario de bolsa)
 *   FX:EUR/USD       divisas (24 h de lunes a viernes)
 */
export type MarketKind = 'crypto' | 'us' | 'fx';

export const MARKET_PREFIX: Record<MarketKind, string> = { crypto: 'BINANCE', us: 'US', fx: 'FX' };

const SYMBOL_RE: Record<MarketKind, RegExp> = {
  crypto: /^[A-Z0-9]{2,30}$/,
  // Tickers de 1 letra (F, T, V) y clases de acción (BRK.B).
  us: /^[A-Z0-9]{1,10}(\.[A-Z0-9]{1,3})?$/,
  fx: /^[A-Z]{3}\/[A-Z]{3}$/,
};

export function kindOfExchange(exchange: string): MarketKind | null {
  const e = exchange.toUpperCase();
  if (e === 'BINANCE') return 'crypto';
  if (e === 'US') return 'us';
  if (e === 'FX') return 'fx';
  return null;
}

export function isValidSymbol(kind: MarketKind, symbol: string): boolean {
  return SYMBOL_RE[kind].test(symbol);
}

/** "Acción", "Divisa"… para la interfaz (lenguaje llano). */
export const KIND_LABEL: Record<MarketKind, string> = { crypto: 'Cripto', us: 'Bolsa de EE. UU.', fx: 'Divisa' };
