import { useCallback, useEffect, useMemo } from 'react';
import { closeOverlay, goToMarkets, navigate, openOverlay, useRouteState } from './app/router';
import { ChartView } from './chart/ChartView';
import { parseRoute } from './core/route';
import type { Timeframe } from './core/types';
import { ensureCatalog, ensureVolumes, setWatched, useMarkets } from './data/markets';
import { PriceHeader } from './features/header/PriceHeader';
import { BottomTabs, type Tab } from './features/nav/BottomTabs';
import { SearchOverlay } from './features/search/SearchOverlay';
import { TimeframeChips } from './features/timeframes/TimeframeChips';
import { Watchlist } from './features/watchlist/Watchlist';
import { useAppStore } from './state/appStore';
import { marketId, splitMarketId, useWatchlist } from './state/watchlistStore';
import { useMediaQuery } from './ui/hooks';
import { ToastHost } from './ui/toast';

/** Precarga del catálogo cuando la app ya está pintada y en vivo. */
const CATALOG_PRELOAD_MS = 5000;

export default function App() {
  const { hash, overlay } = useRouteState();
  const route = parseRoute(hash);
  const lastSymbol = useAppStore((s) => s.symbol);
  const lastTf = useAppStore((s) => s.timeframe);
  const remember = useAppStore((s) => s.remember);

  // La ruta manda; appStore solo recuerda el último gráfico para el próximo arranque.
  const chartRoute = route?.view === 'chart' ? route : null;
  const symbol = chartRoute?.symbol ?? lastSymbol;
  const timeframe = chartRoute?.tf ?? lastTf;
  useEffect(() => {
    if (chartRoute) remember(chartRoute.symbol, chartRoute.tf ?? lastTf);
  }, [chartRoute?.symbol, chartRoute?.tf]);

  const wide = useMediaQuery('(min-width: 768px)');
  const tab: Tab = route?.view === 'markets' ? 'markets' : 'chart';
  const showMarkets = wide || tab === 'markets';
  const chartHidden = !wide && tab === 'markets';
  const searchOpen = overlay === 'search';

  // Precios en vivo de los favoritos (el gráfico ya trae los suyos: no reconectar al cambiar de mercado).
  const favorites = useWatchlist((s) => s.favorites);
  const addRecent = useWatchlist((s) => s.addRecent);
  const watched = useMemo(() => favorites.map((f) => splitMarketId(f).symbol), [favorites]);
  useEffect(() => void setWatched(watched), [watched]);

  useEffect(() => {
    const t = setTimeout(() => void ensureCatalog(), CATALOG_PRELOAD_MS);
    return () => clearTimeout(t);
  }, []);

  const catalog = useMarkets((s) => s.catalog);
  const catalogError = useMarkets((s) => s.catalogError);
  const volumes = useMarkets((s) => s.volumes);
  const source = useMarkets((s) => s.source);

  const openSearch = useCallback(() => {
    openOverlay('search');
    void ensureCatalog();
    void ensureVolumes();
  }, []);

  // "/" o Ctrl/⌘+K abren la búsqueda.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ((e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSearch]);

  const goChart = useCallback(
    (id: string, opts: { replace?: boolean; fromMarkets?: boolean } = {}) => {
      const { exchange, symbol: s } = splitMarketId(id);
      navigate({ view: 'chart', exchange, symbol: s, tf: timeframe }, opts);
    },
    [timeframe],
  );

  const setTimeframe = useCallback(
    (tf: Timeframe) => navigate({ view: 'chart', exchange: 'BINANCE', symbol, tf }, { replace: true }),
    [symbol],
  );

  const onTab = (t: Tab) => {
    if (t === tab) return;
    if (t === 'markets') goToMarkets();
    else navigate({ view: 'chart', exchange: 'BINANCE', symbol, tf: timeframe }, { replace: true });
  };

  return (
    <>
    <div
      className="relative flex h-dvh flex-col overflow-hidden bg-bg md:flex-row"
      inert={searchOpen}
    >
      {showMarkets ? (
        <aside
          className={
            wide
              ? 'flex w-[280px] shrink-0 flex-col border-r border-border xl:w-[300px]'
              : 'absolute inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 flex flex-col bg-bg'
          }
        >
          <Watchlist
            compact={wide}
            activeId={marketId('BINANCE', symbol)}
            // Escritorio: cambiar de mercado sin llenar el historial. Móvil: "atrás" vuelve a Mercados.
            onSelect={(id) => goChart(id, wide ? { replace: true } : { fromMarkets: true })}
            onOpenSearch={openSearch}
          />
        </aside>
      ) : null}

      <main
        className={`flex min-h-0 min-w-0 flex-1 flex-col ${chartHidden ? 'pointer-events-none invisible' : ''}`}
        inert={chartHidden}
        aria-hidden={chartHidden || undefined}
      >
        <PriceHeader symbol={symbol} timeframe={timeframe} onOpenSearch={openSearch} />
        <TimeframeChips value={timeframe} onChange={setTimeframe} />
        <ChartView symbol={symbol} timeframe={timeframe} active={!chartHidden} />
      </main>

      {!wide ? <BottomTabs value={tab} onChange={onTab} /> : null}
    </div>

      {searchOpen ? (
        <SearchOverlay
          symbols={catalog}
          error={catalogError}
          onRetry={() => void ensureCatalog()}
          source={source}
          volume={volumes}
          onSelect={(s) => {
            const id = marketId('BINANCE', s);
            addRecent(id);
            goChart(id); // sustituye la entrada de la búsqueda
          }}
          onClose={closeOverlay}
        />
      ) : null}

      <ToastHost />
    </>
  );
}
