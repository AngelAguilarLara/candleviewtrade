export interface BinanceHost {
  id: 'binance' | 'binance-vision' | 'binance-us';
  label: string;
  rest: string;
  ws: string;
}

/** Orden de preferencia. binance.com da 451 en EE. UU. y el error CORS es opaco, así que se sondea. */
export const BINANCE_HOSTS: BinanceHost[] = [
  // Puerto 443 (también admitido por Binance): el 9443 suele estar bloqueado en redes corporativas.
  { id: 'binance', label: 'Binance', rest: 'https://api.binance.com', ws: 'wss://stream.binance.com:443' },
  {
    id: 'binance-vision',
    label: 'Binance (espejo)',
    rest: 'https://data-api.binance.vision',
    ws: 'wss://data-stream.binance.vision',
  },
  { id: 'binance-us', label: 'Binance.US', rest: 'https://api.binance.us', ws: 'wss://stream.binance.us:9443' },
];

const STORAGE_KEY = 'cvt:binance-host';
const TTL_MS = 24 * 60 * 60 * 1000;
const PROBE_TIMEOUT_MS = 3000;

interface Deps {
  fetch: typeof fetch;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now: () => number;
}

function defaultStorage(): Deps['storage'] {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function probe(host: BinanceHost, f: typeof fetch): Promise<boolean> {
  try {
    const res = await f(`${host.rest}/api/v3/ping`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return res.ok;
  } catch {
    return false;
  }
}

let inflight: Promise<BinanceHost> | null = null;

/** Devuelve el primer host que responde; el ganador se recuerda 24 h. */
export function resolveBinanceHost(deps: Partial<Deps> = {}): Promise<BinanceHost> {
  const d: Deps = {
    fetch: deps.fetch ?? ((...a) => fetch(...a)),
    storage: deps.storage === undefined ? defaultStorage() : deps.storage,
    now: deps.now ?? Date.now,
  };
  // La caché de promesa en memoria solo se usa con dependencias por defecto.
  const useMemo = Object.keys(deps).length === 0;
  if (useMemo && inflight) return inflight;

  const run = (async () => {
    try {
      const raw = d.storage?.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { id: string; at: number };
        const host = BINANCE_HOSTS.find((h) => h.id === saved.id);
        if (host && d.now() - saved.at < TTL_MS) return host;
      }
    } catch {
      /* caché corrupta: se ignora */
    }
    for (const host of BINANCE_HOSTS) {
      if (await probe(host, d.fetch)) {
        try {
          d.storage?.setItem(STORAGE_KEY, JSON.stringify({ id: host.id, at: d.now() }));
        } catch {
          /* almacenamiento bloqueado */
        }
        return host;
      }
    }
    throw new Error('No se pudo conectar con ninguna fuente de Binance');
  })();

  if (useMemo) {
    inflight = run;
    run.catch(() => {
      inflight = null;
    });
  }
  return run;
}

/** Último host elegido (aunque haya caducado), sin red: para no enseñar precios guardados de otro exchange. */
export function knownBinanceHostId(): string | null {
  try {
    const raw = defaultStorage()?.getItem(STORAGE_KEY);
    return raw ? ((JSON.parse(raw) as { id?: string }).id ?? null) : null;
  } catch {
    return null;
  }
}

/** Olvida el host elegido (p. ej. tras fallos repetidos) para volver a sondear. */
export function forgetBinanceHost(): void {
  inflight = null;
  try {
    defaultStorage()?.removeItem(STORAGE_KEY);
  } catch {
    /* nada */
  }
}
