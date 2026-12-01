import { TIMEFRAMES, type Timeframe } from './types';

/**
 * Rutas con hash (funcionan en cualquier hosting estático y en la PWA):
 *   #/mercados
 *   #/ajustes
 *   #/grafico/BINANCE:BTCUSDT?tf=1h
 */
export type Route =
  | { view: 'markets' }
  | { view: 'settings' }
  | { view: 'chart'; exchange: string; symbol: string; tf?: Timeframe };

const SYMBOL_RE = /^[A-Z0-9]{2,30}$/;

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
    const raw = (segs[1] ?? '').toUpperCase();
    const [exchange, symbol] = raw.includes(':') ? raw.split(':', 2) : ['BINANCE', raw];
    if (!SYMBOL_RE.test(symbol)) return null;
    const tf = new URLSearchParams(query).get('tf');
    return { view: 'chart', exchange: exchange || 'BINANCE', symbol, ...(isTimeframe(tf) ? { tf } : {}) };
  }
  return null;
}

export function formatRoute(r: Route): string {
  if (r.view === 'markets') return '#/mercados';
  if (r.view === 'settings') return '#/ajustes';
  const tf = r.tf ? `?tf=${r.tf}` : '';
  return `#/grafico/${r.exchange}:${r.symbol}${tf}`;
}
