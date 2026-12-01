/// <reference lib="webworker" />
import { compactCatalog } from './catalogCompact';

/**
 * Descarga y compacta `exchangeInfo` (~2,6 MB de JSON) fuera del hilo principal,
 * para que la interfaz no se congele en móviles modestos.
 */
self.onmessage = async (e: MessageEvent<{ url: string }>) => {
  try {
    const res = await fetch(e.data.url);
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar la lista de mercados`);
    const data = await res.json();
    self.postMessage({ rows: compactCatalog(data.symbols) });
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : String(err) });
  }
};
