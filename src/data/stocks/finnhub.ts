import type { MarketKind } from '../../core/market';

/**
 * Finnhub (plan gratuito, clave del propio usuario): solo para el PRECIO AL SEGUNDO por WebSocket.
 * El histórico sigue en Twelve Data (las velas por REST de Finnhub son de pago).
 * La clave va en la URL (`?token=`: CORS no admite la cabecera) y SOLO a finnhub.io. Nunca se escribe
 * en mensajes de error, registros ni telemetría (ver `redact`).
 */
export const FINNHUB_REST = 'https://finnhub.io/api/v1';
export const FINNHUB_WS = 'wss://ws.finnhub.io';

/** Símbolo de Finnhub para un mercado de la app (divisas por OANDA: sin verificar con clave real). */
export function finnhubSymbol(kind: Exclude<MarketKind, 'crypto'>, symbol: string): string {
  return kind === 'fx' ? `OANDA:${symbol.replace('/', '_')}` : symbol;
}

export interface FinnhubTrade {
  /** Símbolo de Finnhub. */
  s: string;
  /** Precio. */
  p: number;
  /** Momento (ms UTC). */
  t: number;
  /** Volumen (0 = solo precio, sin operación: divisas/cripto). */
  v: number;
}

export type FinnhubMessage =
  | { type: 'trade'; trades: FinnhubTrade[] }
  | { type: 'ping' }
  | { type: 'error'; msg: string }
  | { type: 'other' };

/** Interpreta un mensaje del WebSocket (descarta operaciones con datos raros). */
export function parseFinnhubMessage(raw: string): FinnhubMessage {
  let m: { type?: string; data?: unknown; msg?: unknown };
  try {
    m = JSON.parse(raw);
  } catch {
    return { type: 'other' };
  }
  if (m.type === 'ping') return { type: 'ping' };
  if (m.type === 'error') return { type: 'error', msg: typeof m.msg === 'string' ? m.msg : '' };
  if (m.type === 'trade' && Array.isArray(m.data)) {
    const trades: FinnhubTrade[] = [];
    for (const x of m.data as Record<string, unknown>[]) {
      const p = Number(x?.p);
      const t = Number(x?.t);
      const v = Number(x?.v ?? 0);
      if (typeof x?.s !== 'string' || !(p > 0) || !Number.isFinite(t) || !Number.isFinite(v) || v < 0) continue;
      trades.push({ s: x.s, p, t, v });
    }
    return { type: 'trade', trades };
  }
  return { type: 'other' };
}

/** Quita la clave de cualquier texto (URL de error, mensaje) antes de mostrarlo o registrarlo. */
export function redact(text: string): string {
  return text.replace(/([?&]token=)[^&\s"']+/gi, '$1***');
}

export type FinnhubKeyCheck = 'ok' | 'invalid' | 'limit' | 'network';

/** Comprueba la clave con `/quote` (gratis, 1 consulta de las 60/min). */
export async function testFinnhubKey(key: string, f: typeof fetch = fetch, signal?: AbortSignal): Promise<FinnhubKeyCheck> {
  let res: Response;
  try {
    res = await f(`${FINNHUB_REST}/quote?${new URLSearchParams({ symbol: 'AAPL', token: key })}`, {
      signal,
      referrerPolicy: 'no-referrer',
    });
  } catch {
    return 'network';
  }
  if (res.status === 401 || res.status === 403) return 'invalid';
  if (res.status === 429) return 'limit';
  if (!res.ok) return 'network';
  const j = (await res.json().catch(() => null)) as { c?: unknown } | null;
  return j && typeof j.c === 'number' ? 'ok' : 'invalid';
}
