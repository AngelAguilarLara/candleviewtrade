import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { SymbolMeta } from '../../core/types';
import { searchSymbols } from '../../core/search';
import { marketId, splitMarketId, useWatchlist } from '../../state/watchlistStore';
import { StarButton } from '../watchlist/StarButton';

interface Props {
  symbols: SymbolMeta[] | null;
  error: string | null;
  onRetry: () => void;
  /** Fuente de datos, para explicar por qué falta un par. */
  source: string | null;
  /** Volumen 24 h en la moneda de cotización, para desempatar y para "Populares". */
  volume: ReadonlyMap<string, number>;
  onSelect: (symbol: string) => void;
  onClose: () => void;
}

const MAX_RESULTS = 40;
/** Monedas estables: no aportan nada en "Más negociados" (precio ≈ 1). */
const STABLE_RE = /^(USD.*|.*USD|EUR.?|DAI|U)$/;

/**
 * Búsqueda de símbolos: pantalla completa en móvil, paleta centrada en escritorio.
 * Patrón combobox (W3C APG): el foco se queda en el campo; ↑/↓ mueven, Enter abre, Esc cierra.
 */
export function SearchOverlay({ symbols, error, onRetry, source, volume, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const recents = useWatchlist((s) => s.recents);
  const clearRecents = useWatchlist((s) => s.clearRecents);

  const bySymbol = useMemo(() => new Map((symbols ?? []).map((s) => [s.symbol, s])), [symbols]);

  const results = useMemo(
    () => (symbols ? searchSymbols(symbols, query, { limit: MAX_RESULTS, volume }) : []),
    [symbols, query, volume],
  );

  // Sin texto: recientes + populares (pares USDT con más volumen).
  const recentItems = useMemo(
    () => recents.map((r) => bySymbol.get(splitMarketId(r).symbol)).filter((s): s is SymbolMeta => !!s),
    [recents, bySymbol],
  );
  const popular = useMemo(() => {
    if (!symbols || !volume.size) return [];
    return symbols
      .filter(
        (s) =>
          s.quote === 'USDT' &&
          !STABLE_RE.test(s.base) &&
          volume.has(s.symbol) &&
          !recents.includes(marketId('BINANCE', s.symbol)),
      )
      .sort((a, b) => (volume.get(b.symbol) ?? 0) - (volume.get(a.symbol) ?? 0))
      .slice(0, 12);
  }, [symbols, volume, recents]);

  const hasQuery = query.trim().length > 0;
  const items = hasQuery ? results : [...recentItems, ...popular];

  useEffect(() => setActive(0), [query]);
  // Si la lista cambia (llegan volúmenes, se borran recientes), la opción activa sigue existiendo.
  useEffect(() => setActive((i) => Math.min(i, Math.max(0, items.length - 1))), [items.length]);

  // Foco al campo al abrir; al cerrar, devolverlo a donde estaba (p. ej. el botón del par).
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => prev?.focus?.();
  }, []);

  // Mantener visible la opción activa.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      // Sin esto, el foco vuelve al botón del par y el mismo Enter lo "pulsa" y reabre la búsqueda.
      e.preventDefault();
      const s = items[active];
      if (s) onSelect(s.symbol);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (query) setQuery('');
      else onClose();
    }
  }

  const optionId = (i: number) => `${listId}-opt-${i}`;

  const renderRow = (s: SymbolMeta, i: number) => (
    <li
      key={s.symbol}
      id={optionId(i)}
      data-index={i}
      role="option"
      aria-selected={i === active}
      onMouseMove={() => setActive(i)}
      onClick={() => onSelect(s.symbol)}
      className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 md:min-h-10 ${
        i === active ? 'bg-surface-2' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <span className="font-semibold">{s.base}</span>
        <span className="text-muted">/{s.quote}</span>
      </div>
      <span className="text-xs text-muted">Cripto · {source ?? 'Binance'}</span>
      <StarButton symbol={marketId('BINANCE', s.symbol)} label={`${s.base}/${s.quote}`} />
    </li>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-bg md:items-center md:bg-black/55 md:pt-[12vh] md:backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={(e) => {
          // Esc cierra aunque el foco no esté en el campo (p. ej. tras pulsar una estrella).
          if (e.key === 'Escape' && e.target !== inputRef.current) {
            e.preventDefault();
            onClose();
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Buscar mercado"
        className="flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] md:max-h-[60vh] md:w-[560px] md:flex-none md:overflow-hidden md:rounded-2xl md:border md:border-border md:bg-surface md:pt-0 md:shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <SearchIcon />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={items.length ? optionId(active) : undefined}
            placeholder="Buscar: btc, eth/usdt, bitcoin…"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="go"
            className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted focus-visible:outline-none"
          />
          <button type="button" onClick={onClose} className="min-h-11 shrink-0 px-2 text-sm font-medium text-accent">
            <span className="md:hidden">Cancelar</span>
            <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-xs text-muted md:inline">Esc</kbd>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          <p className="sr-only" aria-live="polite">
            {hasQuery ? `${results.length} resultados` : ''}
          </p>

          {!symbols && error ? (
            <div className="px-4 py-8 text-center">
              <p className="font-medium">No se pudo cargar la lista de mercados</p>
              <p className="mt-1 text-sm text-muted">{error}</p>
              <button type="button" onClick={onRetry} className="mt-4 min-h-11 rounded-xl bg-accent px-5 font-medium text-white">
                Reintentar
              </button>
            </div>
          ) : !symbols ? (
            <p className="px-4 py-6 text-sm text-muted">Cargando lista de mercados…</p>
          ) : hasQuery && results.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="font-medium">Sin resultados para “{query.trim()}”</p>
              <p className="mt-1 text-sm text-muted">
                Prueba con el ticker (p. ej. “btc”) o el par (“eth/usdt”).
                {source ? ` Buscando en ${source}.` : ''}
              </p>
            </div>
          ) : (
            <ul ref={listRef} id={listId} role="listbox" aria-label="Resultados" className="py-1">
              {!hasQuery && recentItems.length ? (
                <SectionTitle action={{ label: 'Borrar', onClick: clearRecents }}>Recientes</SectionTitle>
              ) : null}
              {!hasQuery
                ? recentItems.map((s, i) => renderRow(s, i))
                : results.map((s, i) => renderRow(s, i))}
              {!hasQuery && popular.length ? <SectionTitle>Más negociados</SectionTitle> : null}
              {!hasQuery ? popular.map((s, i) => renderRow(s, recentItems.length + i)) : null}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children, action }: { children: string; action?: { label: string; onClick: () => void } }) {
  return (
    <li role="presentation" className="flex items-center justify-between px-4 pt-3 pb-1">
      <span className="text-xs font-semibold tracking-wide text-muted uppercase">{children}</span>
      {action ? (
        <button type="button" onClick={action.onClick} className="text-xs text-muted hover:text-text">
          {action.label}
        </button>
      ) : null}
    </li>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
