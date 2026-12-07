import { cryptoName, topicSuggestions } from '../../core/marketNames';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { kindOfExchange, type MarketKind } from '../../core/market';
import type { SymbolMeta } from '../../core/types';
import { searchSymbols } from '../../core/search';
import { searchTd, type StockResult } from '../../data/stocks/twelveData';
import { useKeys } from '../../state/keysStore';
import { marketId, splitMarketId, useWatchlist, type MarketId } from '../../state/watchlistStore';
import { StarButton } from '../watchlist/StarButton';

interface Props {
  symbols: SymbolMeta[] | null;
  error: string | null;
  onRetry: () => void;
  /** Fuente de datos, para explicar por qué falta un par. */
  source: string | null;
  /** Volumen 24 h en la moneda de cotización, para desempatar y para "Populares". */
  volume: ReadonlyMap<string, number>;
  onSelect: (id: MarketId) => void;
  onClose: () => void;
}

type Filter = 'all' | 'crypto' | 'us' | 'fx';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'crypto', label: 'Cripto' },
  { id: 'us', label: 'Acciones' },
  { id: 'fx', label: 'Divisas' },
];

interface Item {
  id: MarketId;
  kind: MarketKind;
  title: string;
  sub?: string;
  badge: string;
}

const MAX_RESULTS = 40;
/** Monedas estables: no aportan nada en "Más negociados" (precio ≈ 1). */
const STABLE_RE = /^(USD.*|.*USD|EUR.?|DAI|U)$/;
const SEARCH_DEBOUNCE_MS = 300;

/** Ejemplos para empezar sin saber qué buscar (acciones y fondos muy conocidos, divisas principales). */
const STOCK_SUGGESTIONS: Item[] = [
  { id: 'US:AAPL', kind: 'us', title: 'AAPL', sub: 'Apple', badge: 'Acción · NASDAQ' },
  { id: 'US:MSFT', kind: 'us', title: 'MSFT', sub: 'Microsoft', badge: 'Acción · NASDAQ' },
  { id: 'US:TSLA', kind: 'us', title: 'TSLA', sub: 'Tesla', badge: 'Acción · NASDAQ' },
  { id: 'US:SPY', kind: 'us', title: 'SPY', sub: 'Las 500 mayores empresas de EE. UU. (S&P 500)', badge: 'Fondo cotizado (ETF)' },
  { id: 'FX:EUR/USD', kind: 'fx', title: 'EUR/USD', sub: 'Euro frente al dólar', badge: 'Divisa' },
];

function cryptoItem(s: SymbolMeta, source: string | null): Item {
  const name = cryptoName(s.base);
  return {
    id: marketId('BINANCE', s.symbol),
    kind: 'crypto',
    title: `${s.base}/${s.quote}`,
    ...(name ? { sub: name } : {}),
    badge: `Cripto · ${source ?? 'Binance'}`,
  };
}

function stockItem(r: StockResult): Item {
  return {
    id: marketId(r.kind === 'us' ? 'US' : 'FX', r.symbol),
    kind: r.kind,
    title: r.symbol,
    sub: r.name,
    badge: r.kind === 'us' ? `${r.typeLabel} · ${r.exchange}` : 'Divisa',
  };
}

/**
 * Búsqueda de mercados: pantalla completa en móvil, paleta centrada en escritorio.
 * Cripto (Binance) al instante; acciones y divisas (Twelve Data, sin gastar consultas) debajo.
 * Patrón combobox (W3C APG): el foco se queda en el campo; ↑/↓ mueven, Enter abre, Esc cierra.
 */
export function SearchOverlay({ symbols, error, onRetry, source, volume, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const recents = useWatchlist((s) => s.recents);
  const favorites = useWatchlist((s) => s.favorites);
  const clearRecents = useWatchlist((s) => s.clearRecents);
  const hasKey = useKeys((s) => !!s.twelveData);

  const bySymbol = useMemo(() => new Map((symbols ?? []).map((s) => [s.symbol, s])), [symbols]);
  const q = query.trim();
  const hasQuery = q.length > 0;
  const wantCrypto = filter === 'all' || filter === 'crypto';
  const wantStocks = filter !== 'crypto';

  // --- Cripto (local) ---
  const cryptoResults = useMemo(
    () => (symbols && hasQuery && wantCrypto ? searchSymbols(symbols, q, { limit: MAX_RESULTS, volume }).map((s) => cryptoItem(s, source)) : []),
    [symbols, q, hasQuery, wantCrypto, volume, source],
  );

  // --- Acciones y divisas (Twelve Data, con espera tras teclear y cancelando la búsqueda anterior) ---
  const [stock, setStock] = useState<{ q: string; items: Item[]; other: number; error: boolean } | null>(null);
  useEffect(() => {
    if (!hasQuery || !wantStocks) {
      setStock(null);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchTd(q, ctrl.signal)
        .then(({ usable, otherMarkets }) => setStock({ q, items: usable.map(stockItem), other: otherMarkets, error: false }))
        .catch(() => {
          if (!ctrl.signal.aborted) setStock({ q, items: [], other: 0, error: true });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, hasQuery, wantStocks]);
  const stockLoading = hasQuery && wantStocks && stock?.q !== q;
  const stockItems = (stock?.q === q ? stock.items : []).filter((i) => filter === 'all' || i.kind === filter);

  // --- Sin texto: recientes + sugerencias ---
  const recentItems = useMemo(
    () =>
      recents
        .map((r): Item | null => {
          const { exchange, symbol } = splitMarketId(r);
          const kind = kindOfExchange(exchange);
          if (kind === 'crypto') {
            const s = bySymbol.get(symbol);
            return s ? cryptoItem(s, source) : null;
          }
          if (kind === 'us') return { id: r, kind, title: symbol, badge: 'Bolsa de EE. UU.' };
          if (kind === 'fx') return { id: r, kind, title: symbol, badge: 'Divisa' };
          return null;
        })
        .filter((x): x is Item => !!x && (filter === 'all' || x.kind === filter)),
    [recents, bySymbol, source, filter],
  );
  const popular = useMemo(() => {
    if (!wantCrypto || !symbols || !volume.size) return [];
    return symbols
      .filter((s) => s.quote === 'USDT' && !STABLE_RE.test(s.base) && volume.has(s.symbol) && !recents.includes(marketId('BINANCE', s.symbol)))
      .sort((a, b) => (volume.get(b.symbol) ?? 0) - (volume.get(a.symbol) ?? 0))
      .slice(0, filter === 'crypto' ? 12 : 6)
      .map((s) => cryptoItem(s, source));
  }, [symbols, volume, recents, source, wantCrypto, filter]);
  const suggestions = useMemo(
    () => STOCK_SUGGESTIONS.filter((s) => (filter === 'all' || s.kind === filter) && filter !== 'crypto' && !recents.includes(s.id)),
    [filter, recents],
  );

  // Palabras comunes ("oro", "S&P", "ibex", "euro") → el mercado que sí se puede ver.
  const topics = useMemo(
    () => (hasQuery && wantStocks ? topicSuggestions(q).filter((t) => filter === 'all' || t.kind === filter) : []),
    [q, hasQuery, wantStocks, filter],
  );
  const topicIds = new Set(topics.map((t) => t.id));

  // Lista plana (para ↑/↓) por secciones.
  const sections: { title: string; items: Item[]; action?: { label: string; onClick: () => void } }[] = hasQuery
    ? [
        // Después de Cripto: "eur" o "sol" no deben llevar con Enter a un atajo si se buscaba un par cripto.
        ...(wantCrypto ? [{ title: 'Cripto', items: cryptoResults }] : []),
        ...(topics.length ? [{ title: 'Quizá buscas', items: topics }] : []),
        ...(wantStocks ? [{ title: 'Acciones y divisas', items: stockItems.filter((i) => !topicIds.has(i.id)) }] : []),
      ]
    : [
        { title: 'Recientes', items: recentItems, action: { label: 'Borrar', onClick: clearRecents } },
        { title: 'Cripto más negociadas', items: popular },
        { title: 'Para empezar en bolsa', items: suggestions },
      ];
  const items = sections.flatMap((s) => s.items);

  useEffect(() => setActive(0), [query, filter]);
  useEffect(() => setActive((i) => Math.min(i, Math.max(0, items.length - 1))), [items.length]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => prev?.focus?.();
  }, []);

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
      const it = items[active];
      if (it) onSelect(it.id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (query) setQuery('');
      else onClose();
    }
  }

  const optionId = (i: number) => `${listId}-opt-${i}`;

  let index = 0;
  const renderRow = (it: Item) => {
    const i = index++;
    return (
      <li
        key={it.id}
        id={optionId(i)}
        data-index={i}
        role="option"
        aria-selected={i === active}
        onMouseMove={() => setActive(i)}
        onClick={() => onSelect(it.id)}
        className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 md:min-h-10 ${i === active ? 'bg-surface-2' : ''}`}
      >
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="shrink-0 font-semibold">{it.title}</span>
          {it.sub ? <span className="min-w-0 truncate text-sm text-muted">{it.sub}</span> : null}
        </div>
        <span className="max-w-[40%] shrink-0 truncate text-right text-xs text-muted">{it.badge}</span>
        {favorites.includes(it.id) ? <span className="sr-only">, en tus mercados</span> : null}
        <StarButton symbol={it.id} label={it.title} />
      </li>
    );
  };

  const cryptoUnavailable = wantCrypto && !symbols;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-bg md:items-center md:bg-black/55 md:pt-[12vh] md:backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={(e) => {
          if (e.key === 'Escape' && e.target !== inputRef.current) {
            e.preventDefault();
            onClose();
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Buscar mercado"
        className="flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] md:max-h-[64vh] md:w-[600px] md:flex-none md:overflow-hidden md:rounded-2xl md:border md:border-border md:bg-surface md:pt-0 md:shadow-2xl"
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
            placeholder="Buscar: bitcoin, Apple, oro, euro…"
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

        <div className="flex gap-1.5 overflow-x-auto border-b border-border px-3 py-2" role="tablist" aria-label="Tipo de mercado">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                inputRef.current?.focus();
              }}
              className={`min-h-10 shrink-0 rounded-full px-3.5 text-sm font-medium ${
                filter === f.id ? 'bg-accent-solid text-white' : 'bg-surface-2 text-muted hover:text-text'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          <p className="sr-only" aria-live="polite">
            {hasQuery && !stockLoading ? (items.length === 1 ? '1 resultado' : `${items.length} resultados`) : ''}
          </p>

          {cryptoUnavailable && error ? (
            <div className="px-4 py-4 text-center">
              <p className="text-sm text-muted">No se pudo cargar la lista de cripto. {error}</p>
              <button type="button" onClick={onRetry} className="mt-2 min-h-10 rounded-xl bg-accent-solid px-4 text-sm font-medium text-white">
                Reintentar
              </button>
            </div>
          ) : null}

          <ul ref={listRef} id={listId} role="listbox" aria-label="Resultados" className="py-1">
            {sections.map((sec) => {
              const isStocks = sec.title === 'Acciones y divisas';
              if (!sec.items.length && !(isStocks && hasQuery)) return null;
              return (
                <SectionBlock key={sec.title} title={sec.title} action={sec.items.length ? sec.action : undefined}>
                  {sec.items.map(renderRow)}
                  {isStocks ? (
                    <StockSectionFooter
                      loading={stockLoading}
                      empty={!stockLoading && !sec.items.length}
                      error={!!stock?.error && stock.q === q}
                      other={stock?.q === q ? stock.other : 0}
                      query={q}
                    />
                  ) : null}
                </SectionBlock>
              );
            })}
            {hasQuery && wantCrypto && !wantStocks && !cryptoResults.length && symbols ? (
              <li role="presentation" className="px-4 py-6 text-center text-sm text-muted">
                Sin resultados para “{q}”. Prueba con el nombre (“bitcoin”) o el par (“eth/usdt”).
              </li>
            ) : null}
            {cryptoUnavailable && !error && wantCrypto ? (
              <li role="presentation" className="px-4 py-3 text-sm text-muted">
                Cargando lista de cripto…
              </li>
            ) : null}
          </ul>

          {wantStocks && !hasKey ? (
            <p className="px-4 pt-1 pb-3 text-xs text-muted">
              Para ver el gráfico de acciones y divisas hace falta una cuenta gratuita de Twelve Data: te lo explicamos paso a paso al abrir una.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StockSectionFooter({ loading, empty, error, other, query }: { loading: boolean; empty: boolean; error: boolean; other: number; query: string }) {
  if (loading)
    return (
      <li role="presentation" className="px-4 py-2 text-sm text-muted">
        Buscando en bolsa…
      </li>
    );
  if (error)
    return (
      <li role="presentation" className="px-4 py-2 text-sm text-muted">
        No se pudo buscar en bolsa (¿sin conexión?).
      </li>
    );
  return (
    <>
      {empty ? (
        <li role="presentation" className="px-4 py-2 text-sm text-muted">
          Nada en la bolsa de EE. UU. ni en divisas para “{query}”. Prueba con el nombre de la empresa (“apple”) o su código (“AAPL”).
        </li>
      ) : null}
      {other > 0 ? (
        <li role="presentation" className="px-4 pb-2 text-xs text-muted">
          {other === 1 ? '1 resultado de otra bolsa' : `${other} resultados de otras bolsas`} (Europa, Asia…) no se pueden ver con el plan gratuito.
        </li>
      ) : null}
    </>
  );
}

function SectionBlock({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onClick: () => void };
  children: React.ReactNode;
}) {
  return (
    <>
      <li role="presentation" className="flex items-center justify-between px-4 pt-3 pb-1">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</span>
        {action ? (
          <button type="button" onClick={action.onClick} className="text-xs text-muted hover:text-text">
            {action.label}
          </button>
        ) : null}
      </li>
      {children}
    </>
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
