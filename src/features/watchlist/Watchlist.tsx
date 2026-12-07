import { useEffect, useMemo, useRef, useState } from 'react';
import { change24h } from '../../core/stats';
import { isAvailable, useMarkets } from '../../data/markets';
import { boardKey, marketBoard } from '../../state/marketBoard';
import { DEFAULT_FAVORITES, splitMarketId, useWatchlist, type WatchSort } from '../../state/watchlistStore';
import { useToast } from '../../ui/toast';
import { WatchRow } from './WatchRow';

interface Props {
  /** Id de mercado activo en el gráfico (BINANCE:BTCUSDT). */
  activeId: string | null;
  onSelect: (id: string) => void;
  onPrefetch?: (id: string) => void;
  onOpenSearch: () => void;
  /** Abre el mapa del día de cripto. */
  onOpenHeatmap?: () => void;
  /** Abre «Comparar criptomonedas». */
  onOpenCompare?: () => void;
  /** Escritorio: cabecera compacta. */
  compact?: boolean;
}

const SORTS: { id: WatchSort; label: string }[] = [
  { id: 'manual', label: 'Mi orden' },
  // Antes "% 24 h": en bolsa el cambio es el de hoy, y "%" a secas no dice qué se ordena.
  { id: 'change', label: 'Por cambio' },
];

/** Lista de favoritos con precio en vivo. En escritorio, ↑/↓ cambia de mercado. */
export function Watchlist({ activeId, onSelect, onPrefetch, onOpenSearch, onOpenHeatmap, onOpenCompare, compact }: Props) {
  const favorites = useWatchlist((s) => s.favorites);
  const sort = useWatchlist((s) => s.sort);
  const setSort = useWatchlist((s) => s.setSort);
  const source = useMarkets((s) => s.source);
  useMarkets((s) => s.catalog); // repintar disponibilidad cuando llega el catálogo
  const listRef = useRef<HTMLUListElement>(null);

  // Orden por %: se recalcula cada 3 s (no en cada tick, para que las filas no "bailen").
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (sort !== 'change') return;
    const t = setInterval(() => setTick((n) => n + 1), 3000);
    return () => clearInterval(t);
  }, [sort]);

  const ordered = useMemo(() => {
    if (sort === 'manual') return favorites;
    const pct = (id: string) => {
      const { exchange, symbol } = splitMarketId(id);
      const t = marketBoard.get(boardKey(exchange, symbol)).ticker;
      return change24h(t?.last, t?.open)?.pct ?? -Infinity;
    };
    return [...favorites].sort((a, b) => pct(b) - pct(a));
  }, [favorites, sort, tick]);

  const removeFavorite = useWatchlist((s) => s.removeFavorite);
  const undoRemove = useWatchlist((s) => s.undoRemove);
  const showToast = useToast((s) => s.show);

  function onKeyDown(e: React.KeyboardEvent) {
    // F: quitar de favoritos el mercado activo (la estrella no es tabulable dentro de la lista).
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey && activeId && favorites.includes(activeId)) {
      e.preventDefault();
      removeFavorite(activeId);
      showToast(`${splitMarketId(activeId).symbol} quitado de favoritos`, { label: 'Deshacer', run: undoRemove });
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = activeId ? ordered.indexOf(activeId) : -1;
    const next = ordered[Math.max(0, Math.min(ordered.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (next && next !== activeId) onSelect(next);
  }

  useEffect(() => {
    if (!activeId) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-id="${CSS.escape(activeId)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Mis mercados">
      <div className={`flex items-center gap-2 px-4 ${compact ? 'pt-3 pb-2 md:px-3' : 'pt-[max(env(safe-area-inset-top),0.75rem)] pb-2'}`}>
        <h2 className={`${compact ? 'text-sm' : 'text-lg'} flex-1 font-semibold tracking-tight`}>Mis mercados</h2>
        <div className="flex rounded-lg bg-surface p-0.5 text-xs" role="group" aria-label="Ordenar">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={sort === s.id}
              onClick={() => setSort(s.id)}
              className={`min-h-10 rounded-md px-3 font-medium ${sort === s.id ? 'bg-surface-2 text-text shadow-sm' : 'text-muted'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenSearch}
        className="mx-4 mb-2 flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-left text-sm text-muted hover:text-text md:mx-3 md:min-h-9"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <span className="min-w-0 flex-1 truncate">Buscar: bitcoin, Apple, oro, euro…</span>
        <kbd className="hidden rounded border border-border px-1.5 text-xs md:inline">/</kbd>
      </button>
      {onOpenHeatmap ? (
        <button
          type="button"
          onClick={onOpenHeatmap}
          className="mx-4 mb-2 flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-accent hover:bg-surface md:mx-3 md:min-h-9"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <rect x="3" y="3" width="8" height="10" rx="1.5" />
            <rect x="13" y="3" width="8" height="6" rx="1.5" />
            <rect x="13" y="11" width="8" height="10" rx="1.5" />
            <rect x="3" y="15" width="8" height="6" rx="1.5" />
          </svg>
          <span className="flex-1">Mapa del día: qué se mueve hoy en cripto</span>
          <span aria-hidden>›</span>
        </button>
      ) : null}
      {onOpenCompare ? (
        <button
          type="button"
          onClick={onOpenCompare}
          className="mx-4 -mt-1 mb-2 flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-accent hover:bg-surface md:mx-3 md:min-h-9"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 17l5-6 4 3 5-7 4 4" />
            <path d="M3 12l5 2 4-4 5 3 4-3" opacity="0.55" />
          </svg>
          <span className="flex-1">Comparar criptomonedas</span>
          <span aria-hidden>›</span>
        </button>
      ) : null}

      {favorites.length === 0 ? (
        <EmptyState onOpenSearch={onOpenSearch} />
      ) : (
        <ul
          ref={listRef}
          role="listbox"
          aria-label="Mercados favoritos (↑/↓ para cambiar, F para quitar)"
          tabIndex={0}
          onKeyDown={onKeyDown}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)] focus-visible:ring-inset"
        >
          {ordered.map((id) => {
            const { exchange, symbol } = splitMarketId(id);
            return (
              <WatchRow
                key={id}
                id={id}
                exchange={exchange}
                symbol={symbol}
                active={id === activeId}
                available={exchange !== 'BINANCE' || isAvailable(symbol)}
                source={source}
                onSelect={() => onSelect(id)}
                onPrefetch={onPrefetch ? () => onPrefetch(id) : undefined}
              />
            );
          })}
        </ul>
      )}

      {source ? <p className="px-4 pt-1 pb-2 text-xs text-muted md:px-3">Datos: {source}</p> : null}
    </section>
  );
}

function EmptyState({ onOpenSearch }: { onOpenSearch: () => void }) {
  const restore = () => useWatchlist.setState({ favorites: DEFAULT_FAVORITES });
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="font-medium">Aún no tienes favoritos</p>
      <p className="text-sm text-muted">Busca un mercado y pulsa la estrella para seguirlo aquí.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onOpenSearch} className="min-h-11 rounded-xl bg-accent-solid px-4 font-medium text-white">
          Buscar mercado
        </button>
        <button type="button" onClick={restore} className="min-h-11 rounded-xl border border-border px-4 font-medium">
          Añadir los populares
        </button>
      </div>
    </div>
  );
}
