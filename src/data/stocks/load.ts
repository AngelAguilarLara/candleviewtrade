/**
 * Carga diferida de los módulos de bolsa y divisas (Twelve Data, Finnhub). Quien solo mira cripto no
 * los descarga: se piden al abrir un mercado que no es cripto o cuando hay una clave de Finnhub.
 * La promesa se reutiliza (cada módulo se descarga una vez); si la descarga falla, se reintenta
 * en la siguiente petición.
 */
let stockFeedMod: Promise<typeof import('./stockFeed')> | null = null;
let finnhubLiveMod: Promise<typeof import('./finnhubLive')> | null = null;

export function loadStockFeed(): Promise<typeof import('./stockFeed')> {
  return (stockFeedMod ??= import('./stockFeed').catch((e: unknown) => {
    stockFeedMod = null;
    throw e;
  }));
}

export function loadFinnhubLive(): Promise<typeof import('./finnhubLive')> {
  return (finnhubLiveMod ??= import('./finnhubLive').catch((e: unknown) => {
    finnhubLiveMod = null;
    throw e;
  }));
}

/** La conexión de Finnhub si ya se pidió su código (para desconectarla sin descargarla). */
export function finnhubLiveIfLoaded(): Promise<typeof import('./finnhubLive')> | null {
  return finnhubLiveMod;
}
