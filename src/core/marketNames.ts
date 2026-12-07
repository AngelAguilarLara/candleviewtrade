import type { MarketKind } from './market';

/**
 * Nombres en palabras llanas (requisito "Público": que quien no sabe de bolsa entienda qué está mirando).
 * Sin React ni red.
 */

/** Nombre de las criptomonedas más conocidas por su código ("BTC" → "Bitcoin"). */
const CRYPTO_NAMES: Record<string, string> = {
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  SOL: 'Solana',
  XRP: 'Ripple',
  DOGE: 'Dogecoin',
  ADA: 'Cardano',
  DOT: 'Polkadot',
  LTC: 'Litecoin',
  LINK: 'Chainlink',
  AVAX: 'Avalanche',
  POL: 'Polygon',
  TRX: 'Tron',
  TON: 'Toncoin',
  SHIB: 'Shiba Inu',
  PEPE: 'Pepe',
  BNB: 'Binance Coin',
  XLM: 'Stellar',
  ATOM: 'Cosmos',
  UNI: 'Uniswap',
  NEAR: 'Near',
  APT: 'Aptos',
  ARB: 'Arbitrum',
  OP: 'Optimism',
  SUI: 'Sui',
  XMR: 'Monero',
  FIL: 'Filecoin',
  BCH: 'Bitcoin Cash',
  ETC: 'Ethereum Classic',
  HYPE: 'Hyperliquid',
  ZEC: 'Zcash',
  HBAR: 'Hedera',
  TAO: 'Bittensor',
  ALGO: 'Algorand',
  ENA: 'Ethena',
  AAVE: 'Aave',
  STRK: 'Starknet',
  XAUT: 'Oro digital (Tether Gold)',
  PAXG: 'Oro digital (PAX Gold)',
  WLD: 'Worldcoin',
  ICP: 'Internet Computer',
  INJ: 'Injective',
  SEI: 'Sei',
  WIF: 'dogwifhat',
  BONK: 'Bonk',
  TRUMP: 'Official Trump',
  USDT: 'Tether',
  USDC: 'USD Coin',
};

export function cryptoName(base: string): string | null {
  return CRYPTO_NAMES[base] ?? null;
}

/** Monedas: [singular, plural]. */
const CURRENCIES: Record<string, [string, string]> = {
  USD: ['dólar', 'dólares'],
  EUR: ['euro', 'euros'],
  GBP: ['libra esterlina', 'libras esterlinas'],
  JPY: ['yen', 'yenes'],
  CHF: ['franco suizo', 'francos suizos'],
  CAD: ['dólar canadiense', 'dólares canadienses'],
  AUD: ['dólar australiano', 'dólares australianos'],
  NZD: ['dólar neozelandés', 'dólares neozelandeses'],
  CNY: ['yuan', 'yuanes'],
  MXN: ['peso mexicano', 'pesos mexicanos'],
  SEK: ['corona sueca', 'coronas suecas'],
  NOK: ['corona noruega', 'coronas noruegas'],
};

/** Monedas digitales que intentan valer 1 dólar: los precios en ellas son, en la práctica, en dólares. */
export const DIGITAL_DOLLARS = new Set(['USDT', 'USDC', 'FDUSD', 'TUSD', 'DAI']);

/**
 * Qué es lo que se ve, en una frase, para la cabecera:
 * - cripto: "Bitcoin · precio en dólares digitales (USDT)";
 * - acciones: "Acción o fondo de EE. UU. · precio en dólares";
 * - divisas: "Cuántos dólares vale 1 euro".
 * `quoteIsDigitalDollar` indica si conviene ofrecer la explicación de USDT.
 */
export function marketDescription(
  kind: MarketKind,
  base: string,
  quote: string,
): { name: string | null; priceIn: string | null; quoteIsDigitalDollar: boolean } {
  if (kind === 'us') return { name: 'Acción o fondo de EE. UU.', priceIn: 'en dólares', quoteIsDigitalDollar: false };
  if (kind === 'fx') {
    const b = CURRENCIES[base];
    const q = CURRENCIES[quote];
    return { name: b && q ? `Cuántos ${q[1]} vale 1 ${b[0]}` : null, priceIn: null, quoteIsDigitalDollar: false };
  }
  const digital = DIGITAL_DOLLARS.has(quote);
  const q = CURRENCIES[quote];
  const priceIn = digital
    ? `en dólares digitales (${quote})`
    : q
      ? `en ${q[1]}`
      : quote
        ? `en ${cryptoName(quote) ?? quote}`
        : null;
  return { name: cryptoName(base), priceIn, quoteIsDigitalDollar: digital };
}

/** Atajos de búsqueda: palabras comunes → el mercado que la app sí puede enseñar. */
export interface TopicSuggestion {
  id: string;
  kind: MarketKind;
  title: string;
  sub: string;
  badge: string;
}

const TOPICS: { words: string[]; s: TopicSuggestion }[] = [
  {
    words: ['oro', 'gold'],
    s: { id: 'US:GLD', kind: 'us', title: 'GLD', sub: 'Oro', badge: 'Fondo que sigue su precio' },
  },
  {
    words: ['plata', 'silver'],
    s: { id: 'US:SLV', kind: 'us', title: 'SLV', sub: 'Plata', badge: 'Fondo que sigue su precio' },
  },
  {
    words: ['petroleo', 'crudo', 'oil', 'brent'],
    s: { id: 'US:USO', kind: 'us', title: 'USO', sub: 'Petróleo', badge: 'Fondo que sigue su precio' },
  },
  {
    words: ['s&p', 's&p500', 'sp500', 'bolsaamericana', 'wallstreet'],
    s: { id: 'US:SPY', kind: 'us', title: 'SPY', sub: 'S&P 500', badge: 'Las 500 mayores de EE. UU.' },
  },
  {
    words: ['nasdaq', 'tecnologicas', 'tecnologia'],
    s: { id: 'US:QQQ', kind: 'us', title: 'QQQ', sub: 'Nasdaq 100', badge: 'Sobre todo tecnológicas' },
  },
  {
    words: ['dow', 'dowjones'],
    s: { id: 'US:DIA', kind: 'us', title: 'DIA', sub: 'Dow Jones', badge: '30 grandes empresas de EE. UU.' },
  },
  {
    words: ['ibex', 'ibex35', 'espana', 'bolsaespanola'],
    s: { id: 'US:EWP', kind: 'us', title: 'EWP', sub: 'España', badge: 'Fondo de grandes empresas españolas' },
  },
  {
    words: ['europa', 'eurostoxx', 'bolsaeuropea'],
    s: { id: 'US:VGK', kind: 'us', title: 'VGK', sub: 'Europa', badge: 'Fondo de grandes empresas europeas' },
  },
  {
    words: ['euro', 'dolar', 'eurodolar'],
    s: { id: 'FX:EUR/USD', kind: 'fx', title: 'EUR/USD', sub: 'Cuántos dólares vale 1 euro', badge: 'Divisa' },
  },
  {
    words: ['libra', 'pound'],
    s: { id: 'FX:GBP/USD', kind: 'fx', title: 'GBP/USD', sub: 'Cuántos dólares vale 1 libra esterlina', badge: 'Divisa' },
  },
  {
    words: ['yen'],
    s: { id: 'FX:USD/JPY', kind: 'fx', title: 'USD/JPY', sub: 'Cuántos yenes vale 1 dólar', badge: 'Divisa' },
  },
];

/** Normaliza: minúsculas, sin tildes ni espacios ("Petróleo" → "petroleo", "S&P 500" → "s&p500"). */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, '');
}

/** Atajos que encajan con lo escrito (palabra entera o su principio, desde 3 letras). */
export function topicSuggestions(query: string): TopicSuggestion[] {
  const q = norm(query);
  if (q.length < 2) return [];
  return TOPICS.filter(({ words }) => words.some((w) => w === q || (q.length >= 3 && w.startsWith(q)))).map((t) => t.s);
}
