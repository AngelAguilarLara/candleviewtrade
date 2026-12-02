import { isValidSymbol, kindOfExchange } from './market';
import { TIMEFRAMES, type Timeframe } from './types';

/**
 * Rutas con hash (funcionan en cualquier hosting estático y en la PWA):
 *   #/mercados
 *   #/ajustes
 *   #/grafico/BINANCE:BTCUSDT?tf=1h
 *   #/grafico/US:AAPL?tf=1d
 *   #/grafico/FX:EUR%2FUSD?tf=1h   (la "/" de las divisas va codificada)
 */
export type Route =
  | { view: 'markets' }
  | { view: 'settings' }
  | { view: 'chart'; exchange: string; symbol: string; tf?: Timeframe };

function isTimeframe(v: string | null): v is Timeframe {
  return !!v && TIMEFRAMES.some((t) => t.id === v);
}

/** Interpreta el hash; devuelve null si no es una ruta conocida. */
export function parseRoute(hash: string): Route | null {
  const h = hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  let segs: string[];
  try {
    segs = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null; // enlace mal codificado (p. ej. "%E0"): se usa la ruta de respaldo
  }
  const view = segs[0]?.toLowerCase();
  if (view === 'mercados' || view === 'markets') return { view: 'markets' };
  if (view === 'ajustes' || view === 'settings') return { view: 'settings' };
  if (view === 'grafico' || view === 'chart') {
    // Una "/" sin codificar (enlace escrito a mano: FX:EUR/USD) parte el símbolo en dos segmentos.
    const raw = segs.slice(1).join('/').toUpperCase();
    const i = raw.indexOf(':');
    const [exchange, symbol] = i >= 0 ? [raw.slice(0, i) || 'BINANCE', raw.slice(i + 1)] : ['BINANCE', raw];
    const kind = kindOfExchange(exchange);
    if (!kind || !isValidSymbol(kind, symbol)) return null;
    const tf = new URLSearchParams(query).get('tf');
    return { view: 'chart', exchange, symbol, ...(isTimeframe(tf) ? { tf } : {}) };
  }
  return null;
}

export function formatRoute(r: Route): string {
  if (r.view === 'markets') return '#/mercados';
  if (r.view === 'settings') return '#/ajustes';
  const tf = r.tf ? `?tf=${r.tf}` : '';
  return `#/grafico/${r.exchange}:${encodeURIComponent(r.symbol)}${tf}`;
}
