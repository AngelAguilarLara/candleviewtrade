import { normTitle, type NewsItem } from './parse';

/**
 * ¿Un titular en español MENCIONA el mercado que se está viendo? Diccionario pequeño y estricto: más
 * vale no marcar una noticia que marcar una que no tiene que ver (crítica: "euro" u "oro" salen en
 * cualquier titular). Se mira el titular y los temas que pone el medio.
 *
 * Las palabras van normalizadas (minúsculas, sin tildes) y se buscan como palabras enteras.
 */
export interface Topic {
  /** Lo que se dice en la etiqueta: "Menciona Apple", "Habla de criptomonedas". */
  label: string;
  /** Palabras o expresiones (ya normalizadas). */
  terms: string[];
  /** Tema general (cripto sin diccionario propio): los titulares no hablan de ESTE mercado en concreto. */
  generic?: boolean;
}

const STOCKS: Record<string, Topic> = {
  AAPL: { label: 'Menciona Apple', terms: ['apple', 'iphone'] },
  MSFT: { label: 'Menciona Microsoft', terms: ['microsoft'] },
  NVDA: { label: 'Menciona Nvidia', terms: ['nvidia'] },
  TSLA: { label: 'Menciona Tesla', terms: ['tesla', 'elon musk'] },
  AMZN: { label: 'Menciona Amazon', terms: ['amazon'] },
  GOOGL: { label: 'Menciona Google', terms: ['google', 'alphabet'] },
  GOOG: { label: 'Menciona Google', terms: ['google', 'alphabet'] },
  // "Meta" es una palabra corriente: solo con contexto inequívoco.
  META: { label: 'Menciona Meta', terms: ['meta platforms', 'facebook', 'instagram', 'whatsapp', 'zuckerberg'] },
  NFLX: { label: 'Menciona Netflix', terms: ['netflix'] },
  AMD: { label: 'Menciona AMD', terms: ['amd'] },
  INTC: { label: 'Menciona Intel', terms: ['intel'] },
  DIS: { label: 'Menciona Disney', terms: ['disney'] },
  NKE: { label: 'Menciona Nike', terms: ['nike'] },
  KO: { label: 'Menciona Coca-Cola', terms: ['coca cola'] },
  JPM: { label: 'Menciona JPMorgan', terms: ['jpmorgan', 'jp morgan'] },
  BA: { label: 'Menciona Boeing', terms: ['boeing'] },
  PLTR: { label: 'Menciona Palantir', terms: ['palantir'] },
  ORCL: { label: 'Menciona Oracle', terms: ['oracle'] },
};

const COINS: Record<string, Topic> = {
  BTC: { label: 'Menciona el bitcoin', terms: ['bitcoin', 'btc'] },
  ETH: { label: 'Menciona ether', terms: ['ethereum', 'ether'] },
  SOL: { label: 'Menciona Solana', terms: ['solana'] },
  XRP: { label: 'Menciona XRP', terms: ['xrp', 'ripple'] },
  DOGE: { label: 'Menciona dogecoin', terms: ['dogecoin'] },
  ADA: { label: 'Menciona Cardano', terms: ['cardano'] },
};

/** Cualquier cripto: lo general (el medio etiqueta estas noticias como "Criptomonedas"). */
const CRYPTO_ANY: Topic = {
  label: 'Habla de criptomonedas',
  generic: true,
  terms: ['criptomonedas', 'criptomoneda', 'criptoactivos', 'criptoactivo', 'stablecoin', 'stablecoins'],
};

/**
 * Divisas: por moneda, solo nombres en singular y bancos centrales ("euros" y "dólares" casi siempre
 * son importes: "300 millones de euros").
 */
const CURRENCIES: Record<string, string[]> = {
  EUR: ['euro', 'bce', 'banco central europeo', 'lagarde', 'eurozona', 'zona euro'],
  USD: ['dolar', 'reserva federal', 'powell'],
  JPY: ['yen', 'banco de japon'],
  GBP: ['libra esterlina', 'banco de inglaterra'],
  CHF: ['franco suizo'],
  CNY: ['yuan'],
  CAD: ['dolar canadiense'],
  AUD: ['dolar australiano'],
  MXN: ['peso mexicano'],
};

/** Nombre llano de cada moneda para la etiqueta. */
const CURRENCY_NAMES: Record<string, string> = {
  EUR: 'el euro',
  USD: 'el dólar',
  JPY: 'el yen',
  GBP: 'la libra',
  CHF: 'el franco suizo',
  CNY: 'el yuan',
  CAD: 'el dólar canadiense',
  AUD: 'el dólar australiano',
  MXN: 'el peso mexicano',
};

/** Tema del mercado abierto, o null si no hay forma fiable de reconocerlo. */
export function topicFor(exchange: string, symbol: string): Topic | null {
  if (exchange === 'US') return STOCKS[symbol.toUpperCase()] ?? null;
  if (exchange === 'FX') {
    const [a, b] = symbol.toUpperCase().split('/');
    const terms = [...(CURRENCIES[a] ?? []), ...(CURRENCIES[b] ?? [])];
    if (!terms.length) return null;
    // "el euro" → "del euro"; "la libra" → "de la libra".
    const names = [a, b].map((c) => CURRENCY_NAMES[c]).filter(Boolean).map((x) => (x.startsWith('el ') ? `del ${x.slice(3)}` : `de ${x}`));
    return { label: `Habla ${names.join(' o ')}`, terms };
  }
  // Cripto (Binance): la moneda base ("BTCUSDT" → BTC).
  const base = symbol.toUpperCase().replace(/(USDT|USDC|FDUSD|BUSD|EUR|BTC|ETH|TRY)$/, '');
  return COINS[base] ?? CRYPTO_ANY;
}

/** Busca palabras enteras ("ether" no casa con "etherna", "yen" no casa con "yendo"). */
function hasTerm(text: string, term: string): boolean {
  let i = text.indexOf(term);
  while (i !== -1) {
    const before = i === 0 ? ' ' : text[i - 1];
    const after = i + term.length >= text.length ? ' ' : text[i + term.length];
    if (before === ' ' && after === ' ') return true;
    i = text.indexOf(term, i + 1);
  }
  return false;
}

/** ¿El titular (o sus temas) menciona el tema? */
export function mentions(item: NewsItem, topic: Topic): boolean {
  const text = normTitle([item.title, ...item.tags].join(' | '));
  return topic.terms.some((t) => hasTerm(text, t));
}
