/**
 * Avisos de precio (con la app abierta): "avísame si el precio llega a X". Lógica pura, sin React ni red.
 * La dirección sale del precio al crearlo: si X está por encima, avisa al subir hasta X; si está por debajo,
 * al bajar hasta X. Así basta con un número, sin preguntar "¿por encima o por debajo?".
 */
export type AlertDirection = 'up' | 'down';

export interface PriceAlert {
  id: string;
  /** Id de mercado (BINANCE:BTCUSDT, US:AAPL, FX:EUR/USD). */
  market: string;
  /** Nombre para enseñar ("BTC/USDT"). */
  label: string;
  target: number;
  direction: AlertDirection;
  /** Precio cuando se creó (para explicarlo y por si hay que revisarlo). */
  from: number;
  createdAt: number;
}

export interface FiredAlert extends PriceAlert {
  firedAt: number;
  /** Precio que hizo saltar el aviso. */
  price: number;
}

export const MAX_ALERTS = 20;
export const MAX_FIRED = 10;

/** Dirección según el precio actual; null si el objetivo es el mismo precio (no tendría sentido). */
export function alertDirection(target: number, current: number): AlertDirection | null {
  if (!(target > 0) || !(current > 0) || target === current) return null;
  return target > current ? 'up' : 'down';
}

/** ¿Ha llegado? Al subir, cuando el precio es igual o mayor; al bajar, igual o menor. */
export function isTriggered(alert: PriceAlert, price: number): boolean {
  if (!(price > 0)) return false;
  return alert.direction === 'up' ? price >= alert.target : price <= alert.target;
}

/** Los avisos que saltan con estos precios (mercado → precio). Los mercados sin precio no se tocan. */
export function triggeredAlerts(alerts: readonly PriceAlert[], prices: ReadonlyMap<string, number>): PriceAlert[] {
  return alerts.filter((a) => {
    const p = prices.get(a.market);
    return p !== undefined && isTriggered(a, p);
  });
}

/** Lo que falta en %, con signo: +2,1 % = tiene que subir un 2,1 %. */
export function distance(alert: PriceAlert, price: number): number {
  return alert.target / price - 1;
}

/**
 * Lee lo que escribe la persona en formato español ("50.000", "0,00001234", "1.234,5"). Un solo punto con 1–2
 * o 4+ decimales se toma como coma decimal ("0.5", "1.23456"), porque mucha gente lo escribe así; "50.000"
 * (tres cifras tras el punto) se toma como miles.
 */
export function parseUserPrice(raw: string): number | null {
  let s = raw.trim().replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else {
    const dots = s.split('.').length - 1;
    if (dots > 1 || /^\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  }
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}
