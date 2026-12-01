import type { SymbolMeta } from './types';

/** Nombres comunes → ticker, para que "bitcoin" o "ether" encuentren su par. */
const NAME_ALIASES: Record<string, string> = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  ether: 'ETH',
  solana: 'SOL',
  ripple: 'XRP',
  dogecoin: 'DOGE',
  cardano: 'ADA',
  polkadot: 'DOT',
  litecoin: 'LTC',
  chainlink: 'LINK',
  avalanche: 'AVAX',
  polygon: 'POL',
  tron: 'TRX',
  toncoin: 'TON',
  shiba: 'SHIB',
  pepe: 'PEPE',
  binance: 'BNB',
  stellar: 'XLM',
  cosmos: 'ATOM',
  uniswap: 'UNI',
  near: 'NEAR',
  aptos: 'APT',
  arbitrum: 'ARB',
  optimism: 'OP',
  sui: 'SUI',
  monero: 'XMR',
  filecoin: 'FIL',
  tether: 'USDT',
};

/** Monedas de cotización preferidas (la más líquida primero). */
const QUOTE_BONUS: Record<string, number> = { USDT: 50, USDC: 40, FDUSD: 30, BTC: 20, EUR: 15, ETH: 10 };

export interface ParsedQuery {
  /** Consulta compacta: mayúsculas, sin separadores ni prefijo de mercado. */
  compact: string;
  /** Si el usuario separó base y cotización ("btc/usdt", "eth usdc"). */
  base?: string;
  quote?: string;
  /** Ticker deducido de un nombre ("bitcoin" → BTC). */
  alias?: string;
}

export function parseQuery(input: string): ParsedQuery {
  let q = input.trim();
  q = q.replace(/^[a-z]+:/i, ''); // "BINANCE:BTCUSDT"
  const alias = NAME_ALIASES[q.toLowerCase().replace(/\s+/g, '')];
  const parts = q.split(/[\s/\-_]+/).filter(Boolean);
  const compact = parts.join('').toUpperCase();
  const out: ParsedQuery = { compact };
  if (alias) out.alias = alias;
  if (parts.length === 2) {
    out.base = parts[0].toUpperCase();
    out.quote = parts[1].toUpperCase();
  }
  return out;
}

function score(s: SymbolMeta, q: ParsedQuery): number {
  const { compact: c } = q;
  let base = 0;
  if (q.base && q.quote) {
    if (s.base === q.base && s.quote === q.quote) base = 1000;
    else if (s.base === q.base && s.quote.startsWith(q.quote)) base = 800;
    else if (s.base.startsWith(q.base) && s.quote.startsWith(q.quote)) base = 500;
  }
  if (!base) {
    if (s.symbol === c) base = 1000;
    else if (s.base === c) base = 900;
    else if (q.alias && s.base === q.alias) base = 850;
    else if (s.symbol.startsWith(c)) base = 700;
    else if (s.base.startsWith(c)) base = 600;
    else if (c.length >= 2 && s.base.includes(c)) base = 300;
  }
  if (!base) return 0;
  return base + (QUOTE_BONUS[s.quote] ?? 0);
}

/**
 * Busca símbolos. Orden: coincidencia exacta > alias > prefijo > contiene; dentro de cada nivel
 * la cotización más líquida (USDT…) y después el volumen 24 h si se conoce.
 */
export function searchSymbols(
  list: readonly SymbolMeta[],
  input: string,
  opts: { limit?: number; volume?: ReadonlyMap<string, number> } = {},
): SymbolMeta[] {
  const q = parseQuery(input);
  if (!q.compact) return [];
  const vol = opts.volume;
  const hits: { s: SymbolMeta; score: number; vol: number }[] = [];
  for (const s of list) {
    const sc = score(s, q);
    if (sc) hits.push({ s, score: sc, vol: vol?.get(s.symbol) ?? 0 });
  }
  hits.sort((a, b) => b.score - a.score || b.vol - a.vol || a.s.symbol.localeCompare(b.s.symbol));
  return hits.slice(0, opts.limit ?? 50).map((h) => h.s);
}
