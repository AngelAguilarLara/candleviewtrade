/** Partes puras del catálogo, compartidas con el Web Worker (sin DOM ni dependencias). */

export interface RawSymbol {
  symbol: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
  filters: { filterType: string; tickSize?: string }[];
}

/** Fila compacta: [símbolo, base, cotización, tickSize]. */
export type CatalogRow = [string, string, string, string];

export function compactCatalog(symbols: readonly RawSymbol[]): CatalogRow[] {
  const rows: CatalogRow[] = [];
  for (const s of symbols) {
    if (s.status !== 'TRADING') continue;
    const tick = s.filters.find((f) => f.filterType === 'PRICE_FILTER')?.tickSize ?? '0.01';
    rows.push([s.symbol, s.baseAsset, s.quoteAsset, tick]);
  }
  return rows;
}
