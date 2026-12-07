import { useCallback, useEffect } from 'react';
import { closeHelp, closeOverlay, goToTab, navigate, openOverlay, useRouteState } from './app/router';
import { ChartView } from './chart/ChartView';
import { parseRoute } from './core/route';
import type { Timeframe } from './core/types';
import { ensureCatalog, ensureVolumes, setWatchedMarkets, useMarkets } from './data/markets';
import { PriceHeader } from './features/header/PriceHeader';
import { BottomTabs, type Tab } from './features/nav/BottomTabs';
import { ChartToolButtons, ChartTypeSheet, IndicatorsSheet } from './features/chartTools/ChartTools';
import { Sheet } from './ui/Sheet';
import { TimeframeChips } from './features/timeframes/TimeframeChips';
import { Watchlist } from './features/watchlist/Watchlist';
import { useAppStore } from './state/appStore';
import { marketId, splitMarketId, useWatchlist } from './state/watchlistStore';
import { useMediaQuery } from './ui/hooks';
import { ToastHost, useToast } from './ui/toast';
import { useKeys } from './state/keysStore';
import { finnhubLiveIfLoaded, loadFinnhubLive } from './data/stocks/load';
import { AlertsSheet, CompareSheet, HeatmapSheet, LessonSheet, HelpSheet, SearchOverlay, SettingsView } from './app/lazyViews';
import { AlertWatcher } from './features/alerts/AlertWatcher';
import { useAlerts } from './state/alertsStore';
import { LazyLayer } from './ui/LazyLayer';
import { isGlossaryId } from './core/glossary';
import { PwaUpdater } from './app/pwa';
import { WelcomeCard } from './features/help/WelcomeCard';
import { StatsContent, StatsPanel, StatsStrip } from './features/stats/StatsPanel';
import { useSettings } from './state/settingsStore';

/** Precarga del catálogo cuando la app ya está pintada y en vivo. */
const CATALOG_PRELOAD_MS = 5000;

const HELP_HINT = 'Toca cualquier texto subrayado con ⓘ para saber qué es';

export default function App() {
  const { hash, overlay, help } = useRouteState();
  const route = parseRoute(hash);
  const lastExchange = useAppStore((s) => s.exchange);
  const lastSymbol = useAppStore((s) => s.symbol);
  const lastTf = useAppStore((s) => s.timeframe);
  const remember = useAppStore((s) => s.remember);

  // La ruta manda; appStore solo recuerda el último gráfico para el próximo arranque.
  const chartRoute = route?.view === 'chart' ? route : null;
  const exchange = chartRoute?.exchange ?? lastExchange;
  const symbol = chartRoute?.symbol ?? lastSymbol;
  const timeframe = chartRoute?.tf ?? lastTf;
  const market = marketId(exchange, symbol);
  useEffect(() => {
    if (chartRoute) remember(chartRoute.exchange, chartRoute.symbol, chartRoute.tf ?? lastTf);
  }, [chartRoute?.exchange, chartRoute?.symbol, chartRoute?.tf]);

  const wide = useMediaQuery('(min-width: 768px)');
  // ≥1200 px hay sitio para el panel de estadísticas fijo; por debajo, se abre como hoja.
  const xwide = useMediaQuery('(min-width: 1200px)');
  const statsPanel = useSettings((s) => s.statsPanel);
  const setStatsPanel = useSettings((s) => s.setStatsPanel);
  const showStatsPanel = xwide && statsPanel;
  const tab: Tab = route?.view === 'markets' ? 'markets' : route?.view === 'settings' ? 'settings' : 'chart';
  const showMarkets = wide || tab === 'markets';
  const showSettingsScreen = !wide && tab === 'settings';
  const chartHidden = !wide && tab !== 'chart';
  // Ajustes como diálogo: siempre que sea una capa (también en estrecho, p. ej. al girar una tablet),
  // y en escritorio también desde la ruta #/ajustes.
  const settingsDialog = overlay === 'settings' || (wide && tab === 'settings');
  const searchOpen = overlay === 'search';
  const anyOverlay = !!overlay || settingsDialog;
  // Ayuda "¿Qué es esto?": apilada encima de todo (también de otra capa, que sigue montada e inactiva).
  const helpId = help && isGlossaryId(help) ? help : null;
  // Ayuda guardada en el historial con un id que ya no existe (versión nueva): cerrarla.
  useEffect(() => {
    if (help && !isGlossaryId(help)) closeHelp();
  }, [help]);

  // Clave de Finnhub (precio al segundo, opcional) → conexión compartida de la pestaña.
  const fhKey = useKeys((s) => s.finnhub);
  // Su código se descarga solo si hay clave (o ya se descargó: entonces se le pasa la clave vacía).
  useEffect(() => {
    let current = true;
    (fhKey ? loadFinnhubLive() : finnhubLiveIfLoaded())?.then(
      (m) => current && m.finnhubLive().setKey(fhKey),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [fhKey]);

  // Una sola vez: avisar de que lo subrayado se explica al tocarlo (sin tapar hojas abiertas).
  const helpHintSeen = useSettings((s) => s.helpHintSeen);
  const setHelpHintSeen = useSettings((s) => s.setHelpHintSeen);
  const showToast = useToast((s) => s.show);
  const covered = !!overlay || !!help;
  const welcomeSeen = useSettings((s) => s.welcomeSeen);
  useEffect(() => {
    // Con la bienvenida a la vista, su texto ya lo dice.
    if (helpHintSeen || !welcomeSeen) return;
    if (covered || tab !== 'chart') {
      if (useToast.getState().toast?.message === HELP_HINT) useToast.getState().dismiss();
      return;
    }
    const t = setTimeout(
      () => {
        // No pisar otro aviso (p. ej. "Quitado de favoritos · Deshacer"): se reintenta más tarde.
        if (useToast.getState().toast) return;
        showToast(HELP_HINT, { label: 'Entendido', run: () => setHelpHintSeen(true) }, Infinity);
      },
      2500,
    );
    return () => clearTimeout(t);
  }, [helpHintSeen, welcomeSeen, tab, covered, showToast, setHelpHintSeen]);

  // Precios en vivo de los favoritos (el gráfico ya trae los suyos: no reconectar al cambiar de mercado).
  const favorites = useWatchlist((s) => s.favorites);
  const addRecent = useWatchlist((s) => s.addRecent);
  // Solo los de Binance van al WebSocket de Binance; los de bolsa guardan su último precio conocido.
  // Más los mercados con avisos de precio: así un aviso de cripto se vigila aunque no sea favorito.
  const alertMarkets = useAlerts((s) => s.alerts.map((a) => a.market).join(' '));
  useEffect(() => {
    const extra = alertMarkets ? alertMarkets.split(' ') : [];
    setWatchedMarkets([...new Set([...favorites, ...extra])]);
  }, [favorites, alertMarkets]);

  useEffect(() => {
    const t = setTimeout(() => void ensureCatalog(), CATALOG_PRELOAD_MS);
    return () => clearTimeout(t);
  }, []);

  const catalog = useMarkets((s) => s.catalog);
  const catalogError = useMarkets((s) => s.catalogError);
  const volumes = useMarkets((s) => s.volumes);
  const source = useMarkets((s) => s.source);

  // Lectura y datos: en ancho se pliega/despliega el panel; si no, hoja.
  const toggleStats = useCallback(() => {
    if (window.matchMedia('(min-width: 1200px)').matches) {
      const s = useSettings.getState();
      s.setStatsPanel(!s.statsPanel);
    } else openOverlay('stats');
  }, []);
  // Solo abrir (la bienvenida): con el panel ya abierto en escritorio ancho, alternar lo cerraría.
  const openReading = useCallback(() => {
    if (window.matchMedia('(min-width: 1200px)').matches) useSettings.getState().setStatsPanel(true);
    else openOverlay('stats');
  }, []);
  // Al plegar con el botón del propio panel, ese botón desaparece: el foco pasa al de la barra.
  const collapseStatsPanel = useCallback(() => {
    setStatsPanel(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('button[aria-label="Lectura y datos"]')?.focus());
  }, [setStatsPanel]);
  // Si la ventana se ensancha con la hoja abierta, el panel aparecería además: cerrar la hoja.
  useEffect(() => {
    if (xwide && overlay === 'stats') {
      closeOverlay();
      setStatsPanel(true);
    }
  }, [xwide, overlay, setStatsPanel]);

  const openSearch = useCallback(() => {
    openOverlay('search');
    void ensureCatalog();
    void ensureVolumes();
  }, []);

  // Atajos: "/" o Ctrl/⌘+K búsqueda, I indicadores, "," ajustes, S o L lectura y datos.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      // Nada de atajos con una capa o el diálogo de Ajustes abiertos (no apilar diálogos).
      if (history.state?.overlay || history.state?.help || (location.hash.startsWith('#/ajustes') && window.matchMedia('(min-width: 768px)').matches)) return;
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
      if ((e.key === '/' && plain) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        openSearch();
      } else if (plain && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        openOverlay('indicators');
      } else if (plain && e.key === ',') {
        e.preventDefault();
        openOverlay('settings');
      } else if (plain && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'l')) {
        // Mantener pulsada no abre/cierra en bucle; en estrecho, solo con el gráfico a la vista.
        if (e.repeat) return;
        if (!window.matchMedia('(min-width: 768px)').matches && !location.hash.startsWith('#/grafico')) return;
        e.preventDefault();
        toggleStats();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSearch, toggleStats]);

  const goChart = useCallback(
    (id: string, opts: { replace?: boolean; fromMarkets?: boolean } = {}) => {
      const { exchange, symbol: s } = splitMarketId(id);
      navigate({ view: 'chart', exchange, symbol: s, tf: timeframe }, opts);
    },
    [timeframe],
  );

  // Desde el aviso: abrir el gráfico de ese mercado (en el móvil, "atrás" vuelve a donde estaba).
  const openAlertMarket = useCallback((id: string) => goChart(id, { fromMarkets: false }), [goChart]);

  const setTimeframe = useCallback(
    (tf: Timeframe) => navigate({ view: 'chart', exchange, symbol, tf }, { replace: true }),
    [exchange, symbol],
  );

  const onTab = (t: Tab) => {
    if (t === tab) return;
    if (t === 'markets') goToTab({ view: 'markets' });
    else if (t === 'settings') goToTab({ view: 'settings' });
    else navigate({ view: 'chart', exchange, symbol, tf: timeframe }, { replace: true });
  };

  const closeSettingsDialog = () => {
    if (overlay === 'settings') closeOverlay();
    else navigate({ view: 'chart', exchange, symbol, tf: timeframe }, { replace: true });
  };

  return (
    <>
    <div
      className="relative flex h-dvh flex-col overflow-hidden bg-bg md:flex-row"
      inert={anyOverlay || !!helpId}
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
            activeId={market}
            // Escritorio: cambiar de mercado sin llenar el historial. Móvil: "atrás" vuelve a Mercados.
            onSelect={(id) => goChart(id, wide ? { replace: true } : { fromMarkets: true })}
            onOpenSearch={openSearch}
            onOpenHeatmap={() => openOverlay('heatmap')}
            onOpenCompare={() => openOverlay('compare')}
          />
        </aside>
      ) : null}

      {showSettingsScreen ? (
        <section
          aria-label="Ajustes"
          className="absolute inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 overflow-y-auto bg-bg"
        >
          <LazyLayer>
            <SettingsView />
          </LazyLayer>
        </section>
      ) : null}

      <main
        className={`flex min-h-0 min-w-0 flex-1 flex-col ${chartHidden ? 'pointer-events-none invisible' : ''}`}
        inert={chartHidden}
        aria-hidden={chartHidden || undefined}
      >
        <PriceHeader
          exchange={exchange}
          symbol={symbol}
          timeframe={timeframe}
          onOpenSearch={openSearch}
          onOpenAlerts={() => openOverlay('alerts')}
          onOpenSettings={wide ? () => openOverlay('settings') : undefined}
        />
        <div className="flex items-center">
          <div className="min-w-0 flex-1">
            <TimeframeChips value={timeframe} onChange={setTimeframe} />
          </div>
          <ChartToolButtons onOpen={(w) => openOverlay(w)} onStats={toggleStats} statsShown={showStatsPanel} />
        </div>
        {!xwide ? <StatsStrip exchange={exchange} symbol={symbol} onOpen={toggleStats} /> : null}
        {/* La bienvenida va encima del gráfico (no lo empuja: en un móvil pequeño lo dejaba sin sitio). */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <ChartView exchange={exchange} symbol={symbol} timeframe={timeframe} active={!chartHidden} />
          <WelcomeCard exchange={exchange} symbol={symbol} timeframe={timeframe} onOpenReading={openReading} />
        </div>
      </main>

      {showStatsPanel ? <StatsPanel exchange={exchange} symbol={symbol} timeframe={timeframe} onCollapse={collapseStatsPanel} /> : null}

      {!wide ? <BottomTabs value={tab} onChange={onTab} /> : null}
    </div>

      {/* Capas: inactivas mientras haya una ayuda encima. */}
      <div className="contents" inert={!!helpId}>
      {searchOpen ? (
        <LazyLayer>
        <SearchOverlay
          symbols={catalog}
          error={catalogError}
          onRetry={() => void ensureCatalog()}
          source={source}
          volume={volumes}
          onSelect={(id) => {
            addRecent(id);
            goChart(id); // sustituye la entrada de la búsqueda
          }}
          onClose={closeOverlay}
        />
        </LazyLayer>
      ) : null}

      {overlay === 'alerts' ? (
        <LazyLayer>
          <AlertsSheet exchange={exchange} symbol={symbol} onClose={closeOverlay} onOpen={(id) => goChart(id)} />
        </LazyLayer>
      ) : null}
      {overlay?.startsWith('lesson-') ? (
        <LazyLayer key={overlay}>
          <LessonSheet id={overlay.slice('lesson-'.length)} onClose={closeOverlay} />
        </LazyLayer>
      ) : null}
      {overlay === 'compare' ? (
        <LazyLayer>
          <CompareSheet initial={exchange === 'BINANCE' ? symbol : null} onClose={closeOverlay} />
        </LazyLayer>
      ) : null}
      {overlay === 'heatmap' ? (
        <LazyLayer>
          <HeatmapSheet
            onClose={closeOverlay}
            onSelect={(id) => {
              addRecent(id);
              goChart(id); // sustituye la entrada del mapa, como la búsqueda
            }}
          />
        </LazyLayer>
      ) : null}
      {overlay === 'chartType' ? <ChartTypeSheet onClose={closeOverlay} /> : null}
      {overlay === 'indicators' ? <IndicatorsSheet onClose={closeOverlay} /> : null}
      {overlay === 'stats' && !xwide ? (
        <Sheet title="Lectura y datos" onClose={closeOverlay}>
          <StatsContent exchange={exchange} symbol={symbol} timeframe={timeframe} />
        </Sheet>
      ) : null}
      {settingsDialog ? (
        <Sheet title="Ajustes" onClose={closeSettingsDialog} wide>
          <LazyLayer>
            <SettingsView compact />
          </LazyLayer>
        </Sheet>
      ) : null}

      </div>

      {helpId ? (
        <LazyLayer key={helpId}>
          <HelpSheet id={helpId} />
        </LazyLayer>
      ) : null}

      <AlertWatcher market={market} onOpen={openAlertMarket} />
      <ToastHost />
      <PwaUpdater />
    </>
  );
}
