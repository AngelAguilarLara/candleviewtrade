import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LastPriceAnimationMode,
  LineSeries,
  LineStyle,
  TrackingModeExitMode,
  createChart,
  createSeriesMarkers,
  createTextWatermark,
  type CreatePriceLineOptions,
  type IChartApi,
  type IPriceLine,
  type MouseEventParams,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type Logical,
  type ITextWatermarkPluginApi,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { Candle, SymbolMeta, Timeframe } from '../core/types';
import { isDailyOrMore, OLDER_PAGE, timeframeSeconds } from '../core/types';
export { OLDER_PAGE };
import { formatPrice } from '../core/format/price';
import { formatChartTime, formatTickMark } from '../core/format/date';
import { fromChartTime, toChartTime } from '../core/time';
import { macdPrecision, type Series } from '../core/indicators';
import { lineSide, SIDE_LABEL, snapPrice, type LineSide, type PriceLineDrawing } from '../core/drawings';
import type { ChartType } from '../state/settingsStore';
import { IndicatorEngine, layoutPanes, mergeCandles, type Enabled, type LegendValues } from './indicatorEngine';
import { readChartColors, type ChartColors } from './theme';
import { viewRange, type ChartView } from './viewRange';
import { distToSegment, logicalOf, priceAt, type TrendLine, type TrendPoint } from '../core/trendLines';
import { TrendLinesPrimitive, type TrendDot, type TrendSeg } from './trendLinePrimitive';

export type { LegendValues } from './indicatorEngine';
export type { ChartView } from './viewRange';

export interface ChartCallbacks {
  /** Vela REAL bajo la cruz (también con Heikin-Ashi o línea), o null al salir. */
  onHover?: (c: Candle | null) => void;
  /** Valores para la leyenda: bajo la cruz o, sin cruz, de la última vela. Agrupado por fotograma. */
  onLegend?: (v: LegendValues | null) => void;
  /** true cuando el usuario se ha desplazado al pasado (mostrar botón "Ahora"). */
  onScrolledAway?: (away: boolean) => void;
  /**
   * Quedan pocas velas a la izquierda: pedir histórico anterior a `beforeUtc` (segundos UTC).
   * La respuesta se entrega con `prependHistory(velas, gen)`; si cambió el símbolo entretanto se descarta.
   */
  onNeedOlder?: (beforeUtc: number, gen: number) => void;
  /**
   * El final de la serie ha cambiado (histórico nuevo o velas en vivo): las últimas velas, incluida la
   * que pueda estar en curso, para la lectura de indicadores. No se llama al anteponer histórico antiguo.
   */
  onTail?: (tail: readonly Candle[]) => void;
  /** Toque (o clic) en el panel del precio: para colocar, mover o elegir líneas del usuario. */
  onTap?: (tap: ChartTap) => void;
  /** Se ha desplazado o ampliado el gráfico (las barras de las líneas pueden tener que recolocarse). */
  onViewMoved?: () => void;
}

export interface ChartTap {
  /** Precio tocado; con el imán activo, el máximo/mínimo/cierre de una vela cercana si lo había. */
  price: number;
  snapped: boolean;
  /** Línea horizontal del usuario bajo el dedo (la más cercana), o null. */
  lineId: string | null;
  /** Línea inclinada bajo el dedo (si está más cerca que cualquier horizontal), o null. */
  trendId: string | null;
  /** Inicio (s UTC) de la vela REAL tocada (o la del imán); null si no hay velas. */
  time: number | null;
}

/** Velas que se pasan a onTail (la lectura usa hasta 1000 cerradas). */
const TAIL = 1001;

/** Con menos de estas velas ocultas a la izquierda se pide más histórico. */
const OLDER_THRESHOLD = 50;

/** «Ver en el gráfico»: velas antes y después de la marcada, y cuánto dura la marca. */
const FOCUS_BEFORE = 24;
const FOCUS_AFTER = 8;
const FOCUS_MS = 30_000;
/** Separación mínima entre velas en «Todo» (px): miles de velas semanales en un móvil. */
const ALL_MIN_SPACING = 0.1;
/** Tope de velas en memoria (móviles). */
const MAX_BARS = 20_000;
/** A partir de tantas velas nuevas de golpe, se repinta con setData en vez de update(). */
const BULK_UPDATE = 300;

const NO_INDICATORS: Enabled = { volume: false, sma: false, ema: false, bb: false, rsi: false, macd: false };

type LineApi = ISeriesApi<'Line'>;

/**
 * Formato de precio por serie (es-ES, decimales propios). Se usa en vez de
 * `localization.priceFormatter`, que lwc aplicaría a TODAS las escalas (RSI y MACD incluidos).
 */
function priceFmt(decimals: number, minMove = 10 ** -decimals) {
  return { type: 'custom' as const, minMove, formatter: (p: number) => formatPrice(p, decimals) };
}

/** Puntos con valor o hueco (`{time}`) para que todas las series compartan el eje. */
function linePoint(time: number, v: number | undefined) {
  return v === undefined ? { time: time as UTCTimestamp } : { time: time as UTCTimestamp, value: v };
}

/**
 * Único módulo que toca lightweight-charts. Recibe velas (tiempo real UTC) y las pinta,
 * como mucho una vez por fotograma. Internamente las velas intradía se desplazan a hora
 * local para que las marcas de día caigan a medianoche local (ver core/time.ts).
 *
 * Todo se indexa igual: `data[i]` (velas reales), `times[i]` (tiempo de gráfico) y los arrays
 * del motor de indicadores. El índice lógico de lwc coincide con `i` porque la serie principal
 * tiene un punto por vela.
 */
export class ChartController {
  private chart: IChartApi;
  private main: ISeriesApi<SeriesType>;
  private chartType: ChartType = 'candles';
  private volume: ISeriesApi<'Histogram'> | null = null;
  private overlays: { ema?: LineApi; sma?: LineApi; bbUpper?: LineApi; bbMid?: LineApi; bbLower?: LineApi } = {};
  private subs: { rsi?: LineApi; macd?: LineApi; signal?: LineApi; hist?: ISeriesApi<'Histogram'> } = {};
  private rsiGuides: IPriceLine[] = [];
  private watermark: ITextWatermarkPluginApi<Time> | null = null;
  private watermarkText = '';
  private colors: ChartColors;
  private precision = 2;
  private minMove = 0.01;
  private dailyOrMore = false;
  private enabled: Enabled = { ...NO_INDICATORS, volume: true };
  private readonly engine = new IndicatorEngine();
  private pending = new Map<number, Candle>();
  private frame: number | null = null;
  private resizeFrame: number | null = null;
  private legendFrame: number | null = null;
  private hoverIndex: number | null = null;
  private away = false;
  /** «Ver en el gráfico» (lecciones): vela a encuadrar y marcar (tiempo UTC, nunca índice: la historia
   *  antigua que llega delante desplaza los índices). `pending`: falta encuadrarla (sin ancho o sin velas). */
  private focus: { time: number; label: string; pending: boolean } | null = null;
  private focusMarkers: ISeriesMarkersPluginApi<Time> | null = null;
  private focusTimer: ReturnType<typeof setTimeout> | null = null;
  private needsInitialRange = false;
  private destroyed = false;
  private resizeObserver: ResizeObserver;
  /** Velas reales y su tiempo de gráfico, en paralelo. */
  private data: Candle[] = [];
  private times: number[] = [];
  private utcToChart = new Map<number, number>();
  private chartToUtc = new Map<number, number>();
  private lastUtcMapped = -Infinity;
  private lastChartMapped = -Infinity;
  /** Petición de histórico anterior en curso / ya no hay más. */
  private loadingOlder = false;
  private historyComplete = false;
  /** Sube con cada símbolo/temporalidad nuevo: invalida respuestas de histórico antiguas. */
  private gen = 0;
  private active = true;
  /** Tras un fallo al pedir histórico: no reintentar antes de esta hora (backoff 2 s → 30 s). */
  private olderRetryAt = 0;
  private olderFailures = 0;
  /** Encuadre pedido ("Último mes", "Todo") a la espera de su histórico; `tf`: la temporalidad que necesita. */
  private pendingView: { view: ChartView; tf: Timeframe; awaitReset: boolean } | null = null;
  private viewRetry: ReturnType<typeof setTimeout> | null = null;
  private currentTf: Timeframe | null = null;
  /** El histórico en pantalla es la copia guardada: luego llega el de la red y lo sustituye. */
  private staleHistory = false;
  private readonly touch: boolean;
  /** Líneas del usuario (techos/suelos) pintadas con createPriceLine sobre la serie principal. */
  private userLines = new Map<string, { api: IPriceLine; price: number; side: LineSide }>();
  private userSpec: { lines: PriceLineDrawing[]; selected: string | null; alerts: number[] } = {
    lines: [],
    selected: null,
    alerts: [],
  };
  /** Imán a velas cercanas al tocar (solo al colocar o mover una línea). */
  private snap = false;
  /** Líneas inclinadas: qué pintar (las da DrawingLayer) y quién las pinta. */
  private trendSpec: { lines: TrendLine[]; selected: string | null; draft: TrendPoint | null; allDay: boolean } = {
    lines: [],
    selected: null,
    draft: null,
    allDay: true,
  };
  private readonly trendPrim = new TrendLinesPrimitive(() => this.trendPixels());
  /** En táctil, el toque que quita la cruz no cuenta como toque en el gráfico. */
  private downHadCrosshair = false;

  constructor(
    container: HTMLElement,
    private readonly cb: ChartCallbacks = {},
  ) {
    this.colors = readChartColors();
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const c = this.colors;
    this.chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: c.bg },
        textColor: c.textMuted,
        fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        fontSize: 11,
        attributionLogo: true,
        // En táctil no se redimensionan paneles (evita arrastres accidentales).
        panes: { enableResize: !this.touch, separatorColor: c.border, separatorHoverColor: c.grid },
      },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      crosshair: {
        // En táctil la cruz se pega a los OHLC: es más fácil apuntar con el dedo.
        mode: this.touch ? CrosshairMode.MagnetOHLC : CrosshairMode.Normal,
        vertLine: { color: c.crosshair, style: LineStyle.Dashed, labelBackgroundColor: c.accent },
        horzLine: { color: c.crosshair, style: LineStyle.Dashed, labelBackgroundColor: c.accent },
      },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.22 } },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        tickMarkFormatter: (time: Time, type: number) => formatTickMark(time as number, type),
      },
      localization: {
        locale: 'es-ES',
        timeFormatter: (time: Time) => formatChartTime(time as number, this.dailyOrMore),
      },
      // Táctil: pulsación larga activa la cruz; el siguiente toque la quita. Arrastre con inercia.
      trackingMode: { exitMode: TrackingModeExitMode.OnNextTap },
      kineticScroll: { touch: true, mouse: false },
      handleScale: { axisPressedMouseMove: true, pinch: true, mouseWheel: true },
    });

    // El panel principal no debe desaparecer al quitar su serie (cambio de tipo con RSI/MACD activos
    // y sin volumen): si no, el precio acabaría en el panel del RSI y se perdería la marca de agua.
    this.chart.panes()[0].setPreserveEmptyPane(true);
    this.main = this.createMain('candles');
    this.main.attachPrimitive(this.trendPrim);
    this.applyVolume(true);

    this.chart.subscribeCrosshairMove((param) => {
      const i = param.point && param.logical !== undefined ? Math.round(param.logical) : -1;
      if (i < 0 || i >= this.data.length) {
        this.hoverIndex = null;
        this.cb.onHover?.(null);
      } else {
        this.hoverIndex = i;
        this.cb.onHover?.(this.data[i]);
      }
      this.scheduleLegend();
    });

    this.resizeObserver = new ResizeObserver(() => {
      if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => {
        this.resizeFrame = null;
        this.applyInitialRange();
        this.applyFocus();
      });
    });
    this.resizeObserver.observe(container);
    // Si el usuario mueve o amplía el gráfico mientras carga "Todo", manda él: se deja de encuadrar.
    const takeOver = () => this.cancelView();
    for (const ev of ['pointerdown', 'wheel', 'touchstart'] as const)
      container.addEventListener(ev, takeOver, { passive: true });
    container.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        // Solo con el dedo: con ratón la cruz sigue al puntero y no hace falta un toque para quitarla.
        this.downHadCrosshair = e.pointerType === 'touch' && this.hoverIndex !== null;
      },
      { capture: true, passive: true },
    );
    this.chart.subscribeClick((p) => this.onClick(p));

    this.chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      if (this.destroyed) return;
      const away = this.chart.timeScale().scrollPosition() < -3;
      if (away !== this.away) {
        this.away = away;
        this.cb.onScrolledAway?.(away);
      }
      this.maybeRequestOlder();
      this.cb.onViewMoved?.();
    });
  }

  /** Solo para depuración en desarrollo. */
  get api(): IChartApi {
    return this.chart;
  }

  // ---------------------------------------------------------------- tiempo

  /**
   * Tiempo real → tiempo de gráfico, estrictamente creciente. Al atrasar la hora (fin del horario
   * de verano) dos horas UTC caen en la misma hora local: la segunda se coloca 1 s después para
   * no romper el orden que exige lwc. Se memoriza para que vivo y relleno usen el mismo valor.
   */
  private toChart(utc: number): number {
    if (this.dailyOrMore) return utc;
    const known = this.utcToChart.get(utc);
    if (known !== undefined) return known;
    let t = toChartTime(utc);
    if (utc > this.lastUtcMapped && t <= this.lastChartMapped) t = this.lastChartMapped + 1;
    this.utcToChart.set(utc, t);
    this.chartToUtc.set(t, utc);
    if (utc > this.lastUtcMapped) {
      this.lastUtcMapped = utc;
      this.lastChartMapped = t;
    }
    return t;
  }

  /** Solo para depuración / pruebas: tiempo de gráfico → UTC. */
  fromChart(t: number): number {
    if (this.dailyOrMore) return t;
    return this.chartToUtc.get(t) ?? fromChartTime(t);
  }

  private resetTimeMap() {
    this.utcToChart.clear();
    this.chartToUtc.clear();
    this.lastUtcMapped = -Infinity;
    this.lastChartMapped = -Infinity;
  }

  /** Reconstruye todos los tiempos de gráfico en orden (tras cargar o anteponer histórico). */
  private rebuildTimes() {
    this.resetTimeMap();
    this.times = this.data.map((c) => this.toChart(c.time));
  }

  // ---------------------------------------------------------------- series

  private createMain(type: ChartType): ISeriesApi<SeriesType> {
    const c = this.colors;
    const priceFormat = priceFmt(this.precision, this.minMove);
    const common = { priceFormat, priceLineColor: c.accent, priceLineStyle: LineStyle.Dotted };
    let s: ISeriesApi<SeriesType>;
    switch (type) {
      case 'bars':
        s = this.chart.addSeries(BarSeries, { ...common, upColor: c.up, downColor: c.down, thinBars: false }, 0);
        break;
      case 'line':
        s = this.chart.addSeries(
          LineSeries,
          { ...common, color: c.accent, lineWidth: 2, lastPriceAnimation: LastPriceAnimationMode.OnDataUpdate },
          0,
        );
        break;
      case 'area':
        s = this.chart.addSeries(
          AreaSeries,
          {
            ...common,
            lineColor: c.accent,
            topColor: c.accentFill,
            bottomColor: 'rgba(0, 0, 0, 0)',
            lineWidth: 2,
            lastPriceAnimation: LastPriceAnimationMode.OnDataUpdate,
          },
          0,
        );
        break;
      default:
        s = this.chart.addSeries(CandlestickSeries, { ...common, ...this.candleColors(type) }, 0);
    }
    // La serie principal debajo de las medias y bandas.
    s.setSeriesOrder(0);
    return s;
  }

  private candleColors(type: ChartType) {
    const c = this.colors;
    if (type === 'hollow') {
      // Subida hueca, bajada rellena: la forma también distingue (daltonismo).
      return {
        upColor: 'rgba(0, 0, 0, 0)',
        downColor: c.down,
        borderVisible: true,
        borderUpColor: c.up,
        borderDownColor: c.down,
        wickUpColor: c.up,
        wickDownColor: c.down,
      };
    }
    return {
      upColor: c.up,
      downColor: c.down,
      borderVisible: false,
      wickUpColor: c.up,
      wickDownColor: c.down,
    };
  }

  /** Punto de la serie principal para la vela i según el tipo de gráfico. */
  private mainPoint(i: number) {
    const time = this.times[i] as UTCTimestamp;
    const t = this.chartType;
    if (t === 'line' || t === 'area') return { time, value: this.data[i].close };
    const c = t === 'heikin' ? this.engine.ha[i] : this.data[i];
    return { time, open: c.open, high: c.high, low: c.low, close: c.close };
  }

  private volumePoint(i: number) {
    const c = this.data[i];
    return {
      time: this.times[i] as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? this.colors.upMuted : this.colors.downMuted,
    };
  }

  private histPoint(i: number) {
    const h = this.engine.macd.hist[i];
    if (h === undefined) return { time: this.times[i] as UTCTimestamp };
    return {
      time: this.times[i] as UTCTimestamp,
      value: h,
      color: h >= 0 ? this.colors.upMuted : this.colors.downMuted,
    };
  }

  /** Pares (serie, array de valores) de las líneas activas, para pintar en bloque. */
  private lineBindings(): [LineApi, Series][] {
    const e = this.engine;
    const o = this.overlays;
    const s = this.subs;
    const out: [LineApi | undefined, Series][] = [
      [o.ema, e.ema],
      [o.sma, e.sma],
      [o.bbUpper, e.bb.upper],
      [o.bbMid, e.bb.mid],
      [o.bbLower, e.bb.lower],
      [s.rsi, e.rsi.out],
      [s.macd, e.macd.macd],
      [s.signal, e.macd.signal],
    ];
    return out.filter((b): b is [LineApi, Series] => !!b[0]);
  }

  private setAllData() {
    const n = this.data.length;
    const idx = Array.from({ length: n }, (_, i) => i);
    this.main.setData(idx.map((i) => this.mainPoint(i)));
    this.volume?.setData(idx.map((i) => this.volumePoint(i)));
    for (const [series, values] of this.lineBindings())
      series.setData(idx.map((i) => linePoint(this.times[i], values[i])));
    this.subs.hist?.setData(idx.map((i) => this.histPoint(i)));
  }

  /** Actualiza en vivo los puntos desde `from` hasta el final, en orden, en todas las series. */
  private updateFrom(from: number) {
    const bindings = this.lineBindings();
    for (let i = from; i < this.data.length; i++) {
      this.main.update(this.mainPoint(i));
      this.volume?.update(this.volumePoint(i));
      for (const [series, values] of bindings) series.update(linePoint(this.times[i], values[i]));
      this.subs.hist?.update(this.histPoint(i));
    }
  }

  private lineOptions(color: string, extra: Record<string, unknown> = {}) {
    return {
      color,
      lineWidth: 1 as const,
      lastValueVisible: false,
      priceLineVisible: false,
      crosshairMarkerVisible: false,
      priceFormat: priceFmt(this.precision, this.minMove),
      ...extra,
    };
  }

  private applyVolume(on: boolean) {
    if (on && !this.volume) {
      this.volume = this.chart.addSeries(
        HistogramSeries,
        { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false },
        0,
      );
      this.chart.priceScale('vol', 0).applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
    } else if (!on && this.volume) {
      this.chart.removeSeries(this.volume);
      this.volume = null;
    }
    // Sin volumen no hace falta reservar el hueco inferior.
    this.main.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: on ? 0.22 : 0.08 } });
  }

  private applyOverlays() {
    const c = this.colors;
    const o = this.overlays;
    const e = this.enabled;
    const sync = (key: keyof typeof o, want: boolean, make: () => LineApi) => {
      if (want && !o[key]) o[key] = make();
      else if (!want && o[key]) {
        this.chart.removeSeries(o[key]!);
        delete o[key];
      }
    };
    sync('ema', e.ema, () => this.chart.addSeries(LineSeries, this.lineOptions(c.ema, { lineWidth: 2 }), 0));
    sync('sma', e.sma, () => this.chart.addSeries(LineSeries, this.lineOptions(c.sma, { lineWidth: 2 }), 0));
    sync('bbUpper', e.bb, () => this.chart.addSeries(LineSeries, this.lineOptions(c.bb), 0));
    sync('bbMid', e.bb, () =>
      this.chart.addSeries(LineSeries, this.lineOptions(c.bb, { lineStyle: LineStyle.Dotted }), 0),
    );
    sync('bbLower', e.bb, () => this.chart.addSeries(LineSeries, this.lineOptions(c.bb), 0));
  }

  /**
   * Paneles inferiores: se quitan todos y se recrean en orden fijo (RSI, MACD). Los índices de
   * panel de lwc cambian al desaparecer uno, así que es más fiable que moverlos.
   */
  private rebuildSubPanes() {
    for (const s of Object.values(this.subs)) if (s) this.chart.removeSeries(s);
    this.subs = {};
    this.rsiGuides = [];
    const c = this.colors;
    const layout = layoutPanes(this.enabled);
    if (layout.rsi !== undefined) {
      const rsi = this.chart.addSeries(
        LineSeries,
        this.lineOptions(c.rsi, {
          lineWidth: 2,
          lastValueVisible: true,
          priceFormat: priceFmt(2),
          // Escala fija 0–100 (no salta al cambiar el valor).
          autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }),
        }),
        layout.rsi,
      );
      this.rsiGuides = [70, 30].map((price) =>
        rsi.createPriceLine({
          price,
          color: c.guide,
          lineStyle: LineStyle.Dashed,
          lineWidth: 1,
          axisLabelVisible: false,
        }),
      );
      this.subs.rsi = rsi;
    }
    if (layout.macd !== undefined) {
      // Precisión extra: con precios como 0,00001 el MACD sería "0,00".
      const fmt = priceFmt(macdPrecision(this.precision));
      this.subs.hist = this.chart.addSeries(
        HistogramSeries,
        { priceFormat: fmt, lastValueVisible: false, priceLineVisible: false },
        layout.macd,
      );
      this.subs.macd = this.chart.addSeries(
        LineSeries,
        this.lineOptions(c.macd, { lineWidth: 2, lastValueVisible: true, priceFormat: fmt }),
        layout.macd,
      );
      this.subs.signal = this.chart.addSeries(
        LineSeries,
        this.lineOptions(c.signal, { lineStyle: LineStyle.Dashed, priceFormat: fmt }),
        layout.macd,
      );
    }
    // Reparto de alto: principal 3, cada panel inferior 1 (≥ 60 % para el principal con 2 paneles).
    const panes = this.chart.panes();
    panes[0]?.setStretchFactor(3);
    for (let p = 1; p < panes.length; p++) panes[p].setStretchFactor(1);
  }

  // ---------------------------------------------------------------- API pública

  /** Cambia el tipo de gráfico sin mover el encuadre. */
  setChartType(type: ChartType) {
    if (this.destroyed || type === this.chartType) return;
    const ts = this.chart.timeScale();
    const range = this.data.length ? ts.getVisibleLogicalRange() : null;
    // La marca de «Ver en el gráfico» va pegada a la serie: se quita y se vuelve a poner en la nueva.
    this.focusMarkers?.detach();
    this.focusMarkers = null;
    this.main.detachPrimitive(this.trendPrim);
    this.chart.removeSeries(this.main);
    this.chartType = type;
    this.main = this.createMain(type);
    this.main.attachPrimitive(this.trendPrim);
    // Las líneas del usuario se fueron con la serie anterior.
    this.userLines.clear();
    this.syncUserLines();
    this.applyVolume(!!this.volume);
    if (type === 'heikin') this.engine.compute(this.data, this.data.length, this.enabled, true);
    if (this.data.length) this.main.setData(this.data.map((_, i) => this.mainPoint(i)));
    if (range) ts.setVisibleLogicalRange(range);
    if (this.focus && !this.focus.pending) this.drawFocus();
  }

  /** Activa/desactiva indicadores. Solo crea/quita las series que cambian. */
  setIndicators(next: Enabled) {
    if (this.destroyed) return;
    const prev = this.enabled;
    this.enabled = { ...next };
    const n = this.data.length;
    // Los recién activados tienen el array vacío → el motor los calcula enteros.
    this.engine.compute(this.data, n, this.enabled, this.chartType === 'heikin');
    const idx = Array.from({ length: n }, (_, i) => i);

    if (prev.volume !== next.volume) {
      this.applyVolume(next.volume);
      if (next.volume) this.volume!.setData(idx.map((i) => this.volumePoint(i)));
    }

    const before = new Set(Object.values(this.overlays));
    this.applyOverlays();
    for (const s of Object.values(this.overlays)) {
      if (!s || before.has(s)) continue;
      const values = this.lineBindings().find(([api]) => api === s)?.[1];
      if (values) s.setData(idx.map((i) => linePoint(this.times[i], values[i])));
    }

    if (prev.rsi !== next.rsi || prev.macd !== next.macd) {
      this.rebuildSubPanes();
      for (const [series, values] of this.lineBindings()) {
        if (series === this.subs.rsi || series === this.subs.macd || series === this.subs.signal) {
          series.setData(idx.map((i) => linePoint(this.times[i], values[i])));
        }
      }
      this.subs.hist?.setData(idx.map((i) => this.histPoint(i)));
    }
    this.scheduleLegend();
  }

  /** Nuevo símbolo o temporalidad: vacía el gráfico hasta que llegue su histórico. */
  reset(tf: Timeframe) {
    if (this.destroyed) return;
    this.gen++;
    this.currentTf = tf;
    // El encuadre sobrevive solo al cambio de temporalidad que lo acompaña; otro (otro mercado, otra
    // temporalidad) lo anula: el usuario ha elegido otra cosa.
    if (this.pendingView?.awaitReset && this.pendingView.tf === tf) this.pendingView.awaitReset = false;
    else this.cancelView();
    this.clearFocus();
    // "Todo" lo baja para que quepa la historia entera; en el resto, más velas en pantalla = más peticiones.
    this.chart.timeScale().applyOptions({ minBarSpacing: 0.5 });
    this.dailyOrMore = isDailyOrMore(tf);
    this.pending.clear();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.resetTimeMap();
    this.data = [];
    this.times = [];
    this.engine.clear();
    this.hoverIndex = null;
    this.loadingOlder = false;
    this.historyComplete = false;
    this.olderRetryAt = 0;
    this.olderFailures = 0;
    this.setAllData();
    this.chart.applyOptions({ timeScale: { timeVisible: !this.dailyOrMore } });
    this.scheduleLegend();
  }

  /** Marca de agua tenue con el mercado y la temporalidad (p. ej. "BTC/USDT · 1h"). */
  setWatermark(text: string) {
    if (this.destroyed) return;
    this.watermarkText = text;
    const options = {
      horzAlign: 'center' as const,
      vertAlign: 'center' as const,
      lines: [{ text, color: this.colors.grid, fontSize: this.touch ? 28 : 40, fontStyle: '600' }],
    };
    if (!this.watermark) this.watermark = createTextWatermark(this.chart.panes()[0], options);
    else this.watermark.applyOptions(options);
  }

  /**
   * Gráfico visible u oculto (pestaña Mercados en móvil). Oculto no pinta: las velas se acumulan
   * y se aplican de golpe al volver.
   */
  setActive(active: boolean) {
    if (this.destroyed || active === this.active) return;
    this.active = active;
    if (!active) {
      this.chart.clearCrosshairPosition();
      this.hoverIndex = null;
      this.cb.onHover?.(null);
    } else if (this.pending.size && this.frame === null) {
      this.frame = requestAnimationFrame(this.flush);
    }
  }

  setMeta(meta: SymbolMeta) {
    if (this.destroyed) return;
    this.precision = meta.precision;
    this.minMove = meta.minMove;
    const priceFormat = priceFmt(meta.precision, meta.minMove);
    this.main.applyOptions({ priceFormat });
    for (const s of Object.values(this.overlays)) s?.applyOptions({ priceFormat });
    if (this.subs.macd) {
      const fmt = priceFmt(macdPrecision(meta.precision));
      for (const s of [this.subs.macd, this.subs.signal, this.subs.hist]) s?.applyOptions({ priceFormat: fmt });
    }
  }

  /** `stale`: es la copia guardada y llegará otra de la red (un encuadre pendiente espera a esa). */
  setHistory(candles: Candle[], stale = false) {
    if (this.destroyed) return;
    this.gen++;
    this.staleHistory = stale;
    // Los índices cambian: la cruz anterior ya no apunta a la misma vela.
    this.hoverIndex = null;
    this.chart.clearCrosshairPosition();
    this.pending.clear();
    this.data = candles.slice();
    this.rebuildTimes();
    this.engine.clear();
    this.engine.compute(this.data, 0, this.enabled, this.chartType === 'heikin');
    // Antes de pintar: setData avisa ya del cambio de rango, todavía con el encuadre anterior (p. ej. el de
    // «Todo», desde la primera vela), y sin esto se pediría historia antigua que nadie ha pedido.
    this.loadingOlder = false;
    this.historyComplete = false;
    this.olderRetryAt = 0;
    this.olderFailures = 0;
    this.needsInitialRange = true;
    this.setAllData();
    // Si se estaba enseñando una vela (lecciones), se vuelve a encuadrar en ella (o se quita si ya no está).
    if (this.focus) this.focus.pending = true;
    // El histórico nuevo se encuadra en el presente: el botón "Ahora" ya no aplica.
    if (this.away) {
      this.away = false;
      this.cb.onScrolledAway?.(false);
    }
    this.applyInitialRange();
    this.scheduleLegend();
    this.syncUserLines();
    this.cb.onTail?.(this.data.slice(-TAIL));
  }

  private maybeRequestOlder() {
    if (
      this.destroyed ||
      (this.staleHistory && this.pendingView) ||
      this.loadingOlder ||
      this.historyComplete ||
      this.needsInitialRange ||
      !this.data.length
    )
      return;
    if (Date.now() < this.olderRetryAt) return;
    const range = this.chart.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const info = this.main.barsInLogicalRange(range);
    if (!info || info.barsBefore >= OLDER_THRESHOLD) return;
    if (this.data.length >= MAX_BARS) {
      this.historyComplete = true;
      return;
    }
    this.loadingOlder = true;
    this.cb.onNeedOlder?.(this.data[0].time, this.gen);
  }

  /**
   * Antepone velas antiguas (respuesta a onNeedOlder). Lista vacía = principio del histórico.
   * Una tanda corta NO se toma como el principio: en divisas se quitan las velas del fin de semana y
   * todas las tandas llegan cortas (al principio de verdad cuesta una petición más, que llega vacía).
   * Mantiene en pantalla las mismas velas que había antes.
   */
  prependHistory(older: Candle[], gen: number) {
    if (this.destroyed || gen !== this.gen) return;
    this.loadingOlder = false;
    this.olderFailures = 0;
    const first = this.data[0]?.time ?? Infinity;
    const add = older.filter((c) => c.time < first);
    if (!add.length) {
      this.historyComplete = true;
      if (this.pendingView) this.runView();
      return;
    }
    const ts = this.chart.timeScale();
    const before = ts.getVisibleLogicalRange();
    // Aplicar antes lo pendiente en vivo para no perderlo con el setData.
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    if (this.pending.size) this.flush();
    this.data = [...add, ...this.data];
    // Índices desplazados y mapa de tiempos (cambio de hora) → recalcular todo desde 0.
    this.rebuildTimes();
    this.engine.clear();
    this.engine.compute(this.data, 0, this.enabled, this.chartType === 'heikin');
    this.setAllData();
    if (this.hoverIndex !== null) this.hoverIndex += add.length;
    const after = ts.getVisibleLogicalRange();
    // Si lwc no ha compensado las barras añadidas por la izquierda, se desplaza a mano.
    if (before && after && Math.abs(after.from - before.from) < 0.5) {
      ts.setVisibleLogicalRange({ from: before.from + add.length, to: before.to + add.length });
    }
    if (this.pendingView) this.runView();
  }

  /**
   * Fallo al pedir histórico: permitir reintentar en el siguiente desplazamiento. `waitMs`: espera que
   * pide la fuente (límite por minuto); `final`: no tiene arreglo hoy (límite diario, sin consultas).
   */
  olderFailed(gen: number, { waitMs = 0, final = false }: { waitMs?: number; final?: boolean } = {}) {
    if (gen !== this.gen) return;
    this.loadingOlder = false;
    // Sin esto, cada fotograma del arrastre lanzaría otra petición (y Binance acabaría bloqueando la IP).
    this.olderFailures++;
    const wait = Math.max(waitMs, Math.min(30_000, 2000 * 2 ** (this.olderFailures - 1)));
    this.olderRetryAt = Date.now() + wait;
    if (!this.pendingView) return;
    // "Todo" a medias: un fallo pasajero (red, límite por minuto) se reintenta solo, porque sin
    // desplazar el gráfico nadie más volvería a pedir. Si no tiene arreglo, se queda con lo que hay.
    if (final || this.olderFailures > 4) return this.finishView();
    if (this.viewRetry) clearTimeout(this.viewRetry);
    this.viewRetry = setTimeout(() => {
      this.viewRetry = null;
      this.maybeRequestOlder();
    }, wait + 100);
  }

  /** El histórico de la red ya está en pantalla (lo guardado se ha puesto al día sin repintar). */
  markFresh() {
    if (this.destroyed || !this.staleHistory) return;
    this.staleHistory = false;
    if (!this.pendingView) return;
    // La puesta al día puede estar aún esperando al fotograma: encuadrar con las velas ya pintadas.
    if (this.pending.size) {
      if (this.frame !== null) cancelAnimationFrame(this.frame);
      this.frame = null;
      this.flush();
    }
    this.runView();
  }

  /** Deja de esperar el encuadre (también si la fuente falla: con la copia guardada se quedaría a medias). */
  cancelView() {
    this.pendingView = null;
    if (this.viewRetry) clearTimeout(this.viewRetry);
    this.viewRetry = null;
  }

  /**
   * "Último mes" o "Todo". `tf` es la temporalidad que necesita: si ya es la del gráfico y hay velas, se
   * aplica ya; si no, cuando llegue su histórico (el que llama cambia la temporalidad justo después).
   */
  requestView(view: ChartView, tf: Timeframe) {
    if (this.destroyed) return;
    this.cancelView();
    this.pendingView = { view, tf, awaitReset: tf !== this.currentTf };
    if (tf === this.currentTf && this.data.length && !this.needsInitialRange) this.runView();
  }

  /**
   * Aplica el encuadre pendiente. Si faltan velas antiguas, encuadra desde la primera: eso deja menos de
   * OLDER_THRESHOLD velas ocultas a la izquierda y el gráfico pide la tanda anterior él solo; al llegar
   * (prependHistory) se vuelve a llamar. Termina cuando llega al principio, al tope o a un fallo.
   */
  private runView() {
    const pv = this.pendingView;
    if (this.destroyed || !pv || pv.tf !== this.currentTf || !this.data.length) return;
    if (this.chart.timeScale().width() === 0) {
      // Sin ancho todavía (pestaña oculta): se aplica con el encuadre inicial, al tenerlo.
      this.needsInitialRange = true;
      return;
    }
    this.needsInitialRange = false;
    // Miles de velas semanales en un móvil (p. ej. Apple desde 1980): ~0,15 px por vela.
    if (pv.view === 'all') this.chart.timeScale().applyOptions({ minBarSpacing: ALL_MIN_SPACING });
    const n = this.data.length;
    // Con la copia guardada se encuadra lo que hay, pero se espera a la de la red para terminar.
    const more = !this.staleHistory && !this.historyComplete && n < MAX_BARS;
    const { from, done } = viewRange(
      pv.view,
      this.data.map((c) => c.time),
      more,
    );
    this.chart.timeScale().setVisibleLogicalRange({ from, to: n + 2 });
    if (done && !this.staleHistory) this.cancelView();
    if (done) return;
    // En un móvil estrecho no caben tantas velas ni a 0,1 px: lwc dejaría ocultas las primeras, el gráfico
    // no pediría más y el encuadre esperaría para siempre. (No vale leer el rango: lwc lo aplica al pintar.)
    if (!this.staleHistory && n + 3 > this.chart.timeScale().width() / ALL_MIN_SPACING) return this.cancelView();
    // Si faltan velas, se ven todas las que hay mientras llegan las anteriores (las pide el gráfico).
    this.maybeRequestOlder();
  }

  /** Tras un fallo al pedir más histórico: encuadra con lo que haya y deja de esperar. */
  private finishView() {
    const pv = this.pendingView;
    this.cancelView();
    if (!pv || pv.tf !== this.currentTf || !this.data.length) return;
    const { from } = viewRange(
      pv.view,
      this.data.map((c) => c.time),
      false,
    );
    this.chart.timeScale().setVisibleLogicalRange({ from, to: this.data.length + 2 });
  }

  /**
   * Encuadre inicial: las últimas velas a ~9 px cada una (≈40 en móvil, hasta 160 en escritorio).
   * Si el gráfico aún no tiene ancho (pestaña oculta, panel plegado) se aplaza hasta que lo tenga.
   */
  private applyInitialRange() {
    if (this.destroyed || !this.needsInitialRange || !this.data.length) return;
    if (this.pendingView?.tf === this.currentTf) return this.runView();
    // Ancho real del área de velas según lwc (su propio autoSize puede ir un fotograma por detrás).
    const width = this.chart.timeScale().width();
    if (width === 0) return;
    this.needsInitialRange = false;
    const bars = Math.max(30, Math.min(160, Math.round(width / 9)));
    const n = this.data.length;
    this.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - bars), to: n + 5 });
    // Si se pidió ver una vela antes de tener velas o ancho, manda ese encuadre.
    this.applyFocus();
  }

  // ---------------------------------------------------------------- «Ver en el gráfico»

  /**
   * Encuadra la vela que empieza en `utc` (con las de antes, para ver de dónde venía el precio) y la
   * marca con una flecha y `label`. Si el gráfico aún no tiene ancho (móvil: se viene de Ajustes) o
   * velas, se hace en cuanto los tenga. La marca se va sola a los 30 s o al cambiar de mercado o de
   * temporalidad; NO al tocar el gráfico (lo primero que hace quien aprende es pulsar la vela para leerla).
   */
  focusCandle(utc: number, label: string) {
    if (this.destroyed) return;
    // Un «Último mes» o «Todo» a medias volvería a encuadrar al llegar más historia.
    this.cancelView();
    this.clearFocus();
    this.focus = { time: utc, label, pending: true };
    this.applyFocus();
  }

  private applyFocus() {
    const f = this.focus;
    if (this.destroyed || !f?.pending || !this.data.length || this.chart.timeScale().width() === 0) return;
    const i = this.indexOfTime(f.time);
    if (i < 0) return this.clearFocus();
    f.pending = false;
    this.needsInitialRange = false;
    const n = this.data.length;
    const span = FOCUS_BEFORE + FOCUS_AFTER;
    // Centrada un poco a la derecha; si es de las últimas, sin pasar del margen normal tras la última vela.
    // Si es de las primeras, el mismo número de velas (sin estirarlas), empezando por el principio.
    const from = Math.max(-2, Math.min(i + FOCUS_AFTER, n + 2) - span);
    this.chart.timeScale().setVisibleLogicalRange({ from, to: Math.min(n + 2, from + span) });
    this.drawFocus();
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => this.clearFocus(), FOCUS_MS);
  }

  private drawFocus() {
    const f = this.focus;
    const i = f ? this.indexOfTime(f.time) : -1;
    if (!f || i < 0) return;
    const markers = [
      {
        time: this.times[i] as Time,
        position: 'aboveBar' as const,
        shape: 'arrowDown' as const,
        color: this.colors.accent,
        text: f.label,
      },
    ];
    if (this.focusMarkers) this.focusMarkers.setMarkers(markers);
    else this.focusMarkers = createSeriesMarkers(this.main, markers);
  }

  private clearFocus() {
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.focusTimer = null;
    this.focusMarkers?.detach();
    this.focusMarkers = null;
    this.focus = null;
  }

  /** Índice de la vela que empieza en `utc` (búsqueda binaria; las velas van en orden), o −1. */
  private indexOfTime(utc: number): number {
    let lo = 0;
    let hi = this.data.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const t = this.data[mid].time;
      if (t === utc) return mid;
      if (t < utc) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  }

  /** Encola velas en vivo; se pintan juntas en el siguiente fotograma. */
  push(candles: Candle[]) {
    if (this.destroyed) return;
    for (const c of candles) this.pending.set(c.time, c);
    if (this.frame === null && this.active) this.frame = requestAnimationFrame(this.flush);
  }

  private flush = () => {
    this.frame = null;
    if (this.destroyed || !this.pending.size) return;
    const items = [...this.pending.values()];
    this.pending.clear();
    const prevLen = this.data.length;
    const from = mergeCandles(this.data, items);
    if (from < 0) return;
    // Se ha corregido una vela anterior a la última: lwc solo actualiza la última con update().
    const rewrote = from < prevLen - 1;
    // Tiempos de las velas nuevas (la actualizada conserva el suyo).
    for (let i = this.times.length; i < this.data.length; i++) this.times.push(this.toChart(this.data[i].time));
    this.engine.compute(this.data, from, this.enabled, this.chartType === 'heikin');
    if (rewrote || this.data.length - from > BULK_UPDATE) {
      // Puesta al día larga (p. ej. tras horas sin red): un setData por serie en vez de miles de update().
      const ts = this.chart.timeScale();
      const range = this.away ? ts.getVisibleLogicalRange() : null;
      this.setAllData();
      if (range) ts.setVisibleLogicalRange(range);
    } else {
      this.updateFrom(from);
    }
    if (this.hoverIndex === null) this.scheduleLegend();
    this.updateLineSides();
    this.cb.onTail?.(this.data.slice(-TAIL));
  };

  private scheduleLegend() {
    if (this.legendFrame !== null || this.destroyed) return;
    this.legendFrame = requestAnimationFrame(() => {
      this.legendFrame = null;
      if (this.destroyed) return;
      const i = this.hoverIndex ?? this.data.length - 1;
      this.cb.onLegend?.(i >= 0 ? this.engine.valuesAt(this.data, i, this.enabled) : null);
    });
  }

  /** Últimas `n` velas reales (UTC), incluidas las pendientes de pintar: para guardarlas en la caché. */
  snapshot(n: number): Candle[] {
    if (this.pending.size) {
      if (this.frame !== null) cancelAnimationFrame(this.frame);
      this.frame = null;
      this.flush();
    }
    return this.data.slice(-n);
  }

  scrollToNow() {
    if (!this.destroyed) this.chart.timeScale().scrollToRealTime();
  }

  /** Reaplica todos los colores tras cambiar de tema o paleta. */
  refreshTheme() {
    if (this.destroyed) return;
    this.colors = readChartColors();
    const c = this.colors;
    this.chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: c.bg },
        textColor: c.textMuted,
        panes: { separatorColor: c.border, separatorHoverColor: c.grid },
      },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      crosshair: {
        vertLine: { color: c.crosshair, labelBackgroundColor: c.accent },
        horzLine: { color: c.crosshair, labelBackgroundColor: c.accent },
      },
    });
    const t = this.chartType;
    if (t === 'line') this.main.applyOptions({ color: c.accent, priceLineColor: c.accent });
    else if (t === 'area')
      this.main.applyOptions({ lineColor: c.accent, topColor: c.accentFill, priceLineColor: c.accent });
    else if (t === 'bars') this.main.applyOptions({ upColor: c.up, downColor: c.down, priceLineColor: c.accent });
    else this.main.applyOptions({ ...this.candleColors(t), priceLineColor: c.accent });
    const o = this.overlays;
    o.ema?.applyOptions({ color: c.ema });
    o.sma?.applyOptions({ color: c.sma });
    for (const s of [o.bbUpper, o.bbMid, o.bbLower]) s?.applyOptions({ color: c.bb });
    this.subs.rsi?.applyOptions({ color: c.rsi });
    for (const g of this.rsiGuides) g.applyOptions({ color: c.guide });
    this.subs.macd?.applyOptions({ color: c.macd });
    this.subs.signal?.applyOptions({ color: c.signal });
    this.syncUserLines();
    // Volumen e histograma llevan color por barra: hay que volver a pasar los datos.
    const idx = this.data.map((_, i) => i);
    this.volume?.setData(idx.map((i) => this.volumePoint(i)));
    this.subs.hist?.setData(idx.map((i) => this.histPoint(i)));
    if (this.watermarkText) this.setWatermark(this.watermarkText);
    if (this.focusMarkers) this.drawFocus();
    this.trendPrim.refresh();
  }

  /** Líneas del usuario de este mercado, la elegida y los precios con aviso (se marcan «· aviso»). */
  setUserLines(lines: readonly PriceLineDrawing[], selected: string | null, alerts: readonly number[] = []) {
    if (this.destroyed) return;
    this.userSpec = { lines: [...lines], selected, alerts: [...alerts] };
    this.syncUserLines();
  }

  /** Imán al tocar: al colocar o mover una línea. */
  setSnap(on: boolean) {
    this.snap = on;
  }

  /**
   * Dónde queda una línea en el panel del precio: `off` si no se ve (y hacia dónde), y si está en la mitad
   * de abajo (la barra de la línea se pone entonces arriba, para no taparla).
   */
  userLinePlace(price: number): { off: 'up' | 'down' | null; low: boolean } {
    const none = { off: null, low: false };
    if (this.destroyed || !this.data.length) return none;
    const y = this.main.priceToCoordinate(price);
    const h = this.chart.panes()[0]?.getHeight() ?? 0;
    if (y === null || h === 0) return none;
    return { off: y < 0 ? 'up' : y > h ? 'down' : null, low: y > h / 2 };
  }

  private onClick(p: MouseEventParams<Time>) {
    if (this.destroyed || !this.cb.onTap || !p.point || (p.paneIndex ?? 0) !== 0 || !this.data.length) return;
    // Ese toque solo quitaba la cruz de la pulsación larga.
    if (this.downHadCrosshair) return;
    const { x, y } = p.point;
    const raw = this.main.coordinateToPrice(y);
    if (raw === null || !Number.isFinite(raw) || raw <= 0) return;
    const tol = this.touch ? 22 : 10;
    // La más cercana de las dos clases: horizontal (distancia vertical) o inclinada (al segmento).
    let lineId: string | null = null;
    let trendId: string | null = null;
    let best = tol;
    for (const [id, l] of this.userLines) {
      const ly = this.main.priceToCoordinate(l.price);
      if (ly !== null && Math.abs(ly - y) <= best) {
        best = Math.abs(ly - y);
        lineId = id;
      }
    }
    for (const s of this.trendPrim.painted) {
      if (!s.id) continue;
      const d = distToSegment(x, y, s.x1, s.y1, s.x2, s.y2, !!s.ext);
      if (d < best) {
        best = d;
        trendId = s.id;
        lineId = null;
      }
    }
    // Vela real tocada (las de después de la última, la última: los puntos van sobre velas reales).
    let i = p.logical === undefined ? this.data.length - 1 : Math.round(p.logical);
    i = Math.max(0, Math.min(this.data.length - 1, i));
    let price: number = raw;
    let snapped = false;
    if (this.snap) {
      // Velas REALES (no Heikin-Ashi); en línea/área solo se ve el cierre.
      const closeOnly = this.chartType === 'line' || this.chartType === 'area';
      const cands: { price: number; y: number | null; i: number }[] = [];
      for (let j = Math.max(0, i - 3); j <= Math.min(this.data.length - 1, i + 3); j++) {
        const c = this.data[j];
        for (const v of closeOnly ? [c.close] : [c.high, c.low, c.close])
          cands.push({ price: v, y: this.main.priceToCoordinate(v), i: j });
      }
      const s = snapPrice(y, cands, this.touch ? 16 : 8);
      if (s !== null) {
        price = s;
        snapped = true;
        // El imán también lleva el punto a esa vela (la más cercana al dedo con ese precio).
        const at = cands.filter((c) => c.price === s).sort((a, b) => Math.abs(a.i - i) - Math.abs(b.i - i))[0];
        if (at) i = at.i;
      }
    }
    this.cb.onTap({ price, snapped, lineId, trendId, time: this.data[i].time });
  }

  // ---------------------------------------------------------------- líneas inclinadas

  /** Las líneas inclinadas de este mercado, la elegida y el primer punto de una a medio poner. */
  setTrendLines(lines: readonly TrendLine[], selected: string | null, draft: TrendPoint | null, allDay: boolean) {
    if (this.destroyed) return;
    this.trendSpec = { lines: [...lines], selected, draft, allDay };
    this.trendPrim.refresh();
  }

  /** Índice lógico (con decimales) de un punto en las velas de ahora; null si no se puede situar. */
  private trendLogical(t: number): number | null {
    if (!this.currentTf) return null;
    return logicalOf(this.data, t, timeframeSeconds(this.currentTf), this.trendSpec.allDay);
  }

  /**
   * Por dónde pasa la línea ahora (dentro de la última vela) y dónde queda en el panel (para la barra).
   * `loading`: aún no hay velas (cambio de temporalidad). `now` null sin `loading`: empieza antes de las
   * velas cargadas (en bolsa/divisas no se dibuja hasta tenerlas).
   */
  trendInfo(line: TrendLine): { now: number | null; low: boolean; loading: boolean } {
    if (!this.data.length || !this.currentTf) return { now: null, low: false, loading: true };
    const la = this.trendLogical(line.a.t);
    const lb = this.trendLogical(line.b.t);
    const at = this.trendLogical(Date.now() / 1000);
    if (la === null || lb === null || at === null) return { now: null, low: false, loading: false };
    const now = priceAt(la, line.a.price, lb, line.b.price, at);
    const y = this.main.priceToCoordinate(line.b.price);
    const h = this.chart.panes()[0]?.getHeight() ?? 0;
    return { now: now > 0 ? now : null, low: y !== null && h > 0 && y > h / 2, loading: false };
  }

  /** Cuántas de estas líneas no se pueden dibujar aún (empiezan antes de las velas cargadas). */
  trendsHidden(lines: readonly TrendLine[]): number {
    if (!this.data.length || !this.currentTf) return 0;
    return lines.filter((l) => this.trendLogical(l.a.t) === null).length;
  }

  /** Píxeles de las líneas y del punto a medio poner, con la vista de ahora (lo pinta trendPrim). */
  private trendPixels(): { segs: TrendSeg[]; dots: TrendDot[] } {
    const segs: TrendSeg[] = [];
    const dots: TrendDot[] = [];
    if (this.destroyed || !this.data.length) return { segs, dots };
    const ts = this.chart.timeScale();
    const c = this.colors;
    const xy = (p: TrendPoint): [number, number] | null => {
      const l = this.trendLogical(p.t);
      if (l === null) return null;
      const x = ts.logicalToCoordinate(l as Logical);
      const y = this.main.priceToCoordinate(p.price);
      return x === null || y === null ? null : [x, y];
    };
    const right = ts.width();
    for (const line of this.trendSpec.lines) {
      const a = xy(line.a);
      const b = xy(line.b);
      if (!a || !b) continue;
      const selected = line.id === this.trendSpec.selected;
      // Prolongación hasta el borde derecho (con un tope, por si la línea es casi vertical).
      let ext: TrendSeg['ext'] = null;
      // Con menos de 1 px de ancho (los dos puntos en la misma vela grande) no se prolonga.
      if (b[0] - a[0] >= 1 && right > b[0]) {
        const k = Math.min((right - b[0]) / (b[0] - a[0]), 1e4);
        ext = { x: b[0] + (b[0] - a[0]) * k, y: b[1] + (b[1] - a[1]) * k };
      }
      segs.push({
        id: line.id,
        x1: a[0],
        y1: a[1],
        x2: b[0],
        y2: b[1],
        ext,
        color: selected ? c.accent2 : c.draw,
        width: selected ? 2.5 : 1.5,
        handles: selected,
      });
    }
    const d = this.trendSpec.draft && xy(this.trendSpec.draft);
    if (d) dots.push({ x: d[0], y: d[1], color: c.accent2 });
    return { segs, dots };
  }

  /** Solo para comprobarlo en desarrollo: lo último pintado. */
  trendDebug(): readonly TrendSeg[] {
    return this.trendPrim.painted;
  }

  /** Crea, actualiza o quita las líneas pintadas según `userSpec`. */
  private syncUserLines() {
    if (this.destroyed) return;
    const want = new Set(this.userSpec.lines.map((l) => l.id));
    for (const [id, l] of this.userLines) {
      if (want.has(id)) continue;
      this.main.removePriceLine(l.api);
      this.userLines.delete(id);
    }
    const last = this.data.at(-1)?.close;
    for (const spec of this.userSpec.lines) {
      const cur = this.userLines.get(spec.id);
      const side = last === undefined ? (cur?.side ?? 'techo') : lineSide(spec.price, last, cur?.side);
      const opts = this.userLineOptions(spec.id, spec.price, side);
      if (cur) {
        cur.api.applyOptions(opts);
        cur.price = spec.price;
        cur.side = side;
      } else {
        this.userLines.set(spec.id, { api: this.main.createPriceLine(opts), price: spec.price, side });
      }
    }
  }

  /** Con cada precio nuevo: «Techo» pasa a «Suelo» (y al revés) si el precio cruza la línea con margen. */
  private updateLineSides() {
    const last = this.data.at(-1)?.close;
    if (last === undefined) return;
    for (const [id, l] of this.userLines) {
      const side = lineSide(l.price, last, l.side);
      if (side === l.side) continue;
      l.side = side;
      l.api.applyOptions({ title: this.userLineOptions(id, l.price, side).title });
    }
  }

  private userLineOptions(id: string, price: number, side: LineSide): CreatePriceLineOptions {
    const c = this.colors;
    const selected = id === this.userSpec.selected;
    const alert = this.userSpec.alerts.some((a) => Math.abs(a - price) <= Math.abs(price) * 1e-9);
    const color = selected ? c.accent2 : c.draw;
    return {
      id,
      price: price as CreatePriceLineOptions['price'],
      color,
      lineWidth: selected ? 2 : 1,
      lineStyle: selected ? LineStyle.Solid : LineStyle.Dashed,
      axisLabelVisible: true,
      axisLabelColor: color,
      axisLabelTextColor: c.bg,
      title: SIDE_LABEL[side] + (alert ? ' · aviso' : ''),
    };
  }

  /** Imagen del gráfico tal como se ve (para compartir), con los colores de fondo y texto del tema. */
  screenshot(): { canvas: HTMLCanvasElement; bg: string; text: string; muted: string } | null {
    if (this.destroyed || !this.data.length) return null;
    return {
      canvas: this.chart.takeScreenshot(),
      bg: this.colors.bg,
      text: this.colors.text,
      muted: this.colors.textMuted,
    };
  }

  destroy() {
    this.destroyed = true;
    this.cancelView();
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.resizeObserver.disconnect();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
    if (this.legendFrame !== null) cancelAnimationFrame(this.legendFrame);
    this.chart.remove();
  }
}
