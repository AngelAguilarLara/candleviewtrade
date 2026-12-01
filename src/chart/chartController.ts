import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  TrackingModeExitMode,
  createChart,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { Candle, SymbolMeta, Timeframe } from '../core/types';
import { isDailyOrMore } from '../core/types';
import { formatPrice } from '../core/format/price';
import { formatChartTime, formatTickMark } from '../core/format/date';
import { fromChartTime, toChartTime } from '../core/time';
import { readChartColors, type ChartColors } from './theme';

export interface ChartCallbacks {
  /** Vela bajo la cruz (con su tiempo real UTC), o null al salir. */
  onHover?: (c: Candle | null) => void;
  /** true cuando el usuario se ha desplazado al pasado (mostrar botón "Ahora"). */
  onScrolledAway?: (away: boolean) => void;
  /**
   * Quedan pocas velas a la izquierda: pedir histórico anterior a `beforeUtc` (segundos UTC).
   * La respuesta se entrega con `prependHistory(velas, gen)`; si cambió el símbolo entretanto se descarta.
   */
  onNeedOlder?: (beforeUtc: number, gen: number) => void;
}

/** Con menos de estas velas ocultas a la izquierda se pide más histórico. */
const OLDER_THRESHOLD = 50;
/** Velas por petición de histórico (si llegan menos, es el principio del listado). */
export const OLDER_PAGE = 1000;
/** Tope de velas en memoria (móviles). */
const MAX_BARS = 20_000;

/**
 * Único módulo que toca lightweight-charts. Recibe velas (tiempo real UTC) y las pinta,
 * como mucho una vez por fotograma. Internamente las velas intradía se desplazan a hora
 * local para que las marcas de día caigan a medianoche local (ver core/time.ts).
 */
export class ChartController {
  private chart: IChartApi;
  private candles: ISeriesApi<'Candlestick'>;
  private volume: ISeriesApi<'Histogram'>;
  private colors: ChartColors;
  private precision = 2;
  private dailyOrMore = false;
  private pending = new Map<number, Candle>();
  private frame: number | null = null;
  private resizeFrame: number | null = null;
  /** Última vela pintada (tiempo de gráfico). */
  private lastChartTime = -Infinity;
  private away = false;
  private barCount = 0;
  private needsInitialRange = false;
  private destroyed = false;
  private resizeObserver: ResizeObserver;
  /** Copia de las velas pintadas, para recolorear el volumen al cambiar de tema. */
  private data: Candle[] = [];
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

  constructor(
    container: HTMLElement,
    private readonly cb: ChartCallbacks = {},
  ) {
    this.colors = readChartColors();
    const c = this.colors;
    this.chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: c.bg },
        textColor: c.textMuted,
        fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        fontSize: 11,
        attributionLogo: true,
      },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      crosshair: {
        mode: CrosshairMode.Normal,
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
        priceFormatter: (p: number) => formatPrice(p, this.precision),
        timeFormatter: (time: Time) => formatChartTime(time as number, this.dailyOrMore),
      },
      // Táctil: pulsación larga activa la cruz; el siguiente toque la quita. Arrastre con inercia.
      trackingMode: { exitMode: TrackingModeExitMode.OnNextTap },
      kineticScroll: { touch: true, mouse: false },
      handleScale: { axisPressedMouseMove: true, pinch: true, mouseWheel: true },
    });

    this.candles = this.chart.addSeries(CandlestickSeries, {
      upColor: c.up,
      downColor: c.down,
      borderVisible: false,
      wickUpColor: c.up,
      wickDownColor: c.down,
      priceLineColor: c.accent,
      priceLineStyle: LineStyle.Dotted,
    });

    this.volume = this.chart.addSeries(HistogramSeries, {
      priceScaleId: 'vol',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    this.chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });

    this.chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.point) return this.cb.onHover?.(null);
      const d = param.seriesData.get(this.candles) as CandlestickData | undefined;
      const v = param.seriesData.get(this.volume) as HistogramData | undefined;
      if (!d || d.open === undefined) return this.cb.onHover?.(null);
      this.cb.onHover?.({
        time: this.fromChart(d.time as number),
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        volume: v?.value ?? 0,
      });
    });

    this.resizeObserver = new ResizeObserver(() => {
      if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
      this.resizeFrame = requestAnimationFrame(() => {
        this.resizeFrame = null;
        this.applyInitialRange();
      });
    });
    this.resizeObserver.observe(container);

    this.chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      if (this.destroyed) return;
      const away = this.chart.timeScale().scrollPosition() < -3;
      if (away !== this.away) {
        this.away = away;
        this.cb.onScrolledAway?.(away);
      }
      this.maybeRequestOlder();
    });
  }

  /** Solo para depuración en desarrollo. */
  get api(): IChartApi {
    return this.chart;
  }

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

  private fromChart(t: number): number {
    if (this.dailyOrMore) return t;
    return this.chartToUtc.get(t) ?? fromChartTime(t);
  }

  private resetTimeMap() {
    this.utcToChart.clear();
    this.chartToUtc.clear();
    this.lastUtcMapped = -Infinity;
    this.lastChartMapped = -Infinity;
  }

  private candleBar(c: Candle): CandlestickData<UTCTimestamp> {
    return { time: this.toChart(c.time) as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close };
  }

  private volumeBar(c: Candle): HistogramData<UTCTimestamp> {
    return {
      time: this.toChart(c.time) as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? this.colors.upMuted : this.colors.downMuted,
    };
  }

  /** Nuevo símbolo o temporalidad: vacía el gráfico hasta que llegue su histórico. */
  reset(tf: Timeframe) {
    if (this.destroyed) return;
    this.gen++;
    this.dailyOrMore = isDailyOrMore(tf);
    this.pending.clear();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.resetTimeMap();
    this.data = [];
    this.barCount = 0;
    this.lastChartTime = -Infinity;
    this.loadingOlder = false;
    this.historyComplete = false;
    this.olderRetryAt = 0;
    this.olderFailures = 0;
    this.candles.setData([]);
    this.volume.setData([]);
    this.chart.applyOptions({ timeScale: { timeVisible: !this.dailyOrMore } });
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
      this.cb.onHover?.(null);
    } else if (this.pending.size && this.frame === null) {
      this.frame = requestAnimationFrame(this.flush);
    }
  }

  setMeta(meta: SymbolMeta) {
    this.precision = meta.precision;
    this.candles.applyOptions({
      priceFormat: { type: 'price', precision: meta.precision, minMove: meta.minMove },
    });
  }

  setHistory(candles: Candle[]) {
    if (this.destroyed) return;
    this.gen++;
    this.pending.clear();
    this.resetTimeMap();
    this.data = candles.slice();
    this.candles.setData(candles.map((c) => this.candleBar(c)));
    this.volume.setData(candles.map((c) => this.volumeBar(c)));
    this.lastChartTime = candles.length ? this.toChart(candles.at(-1)!.time) : -Infinity;
    this.barCount = candles.length;
    this.loadingOlder = false;
    this.historyComplete = false;
    this.olderRetryAt = 0;
    this.olderFailures = 0;
    this.needsInitialRange = true;
    // El histórico nuevo se encuadra en el presente: el botón "Ahora" ya no aplica.
    if (this.away) {
      this.away = false;
      this.cb.onScrolledAway?.(false);
    }
    this.applyInitialRange();
  }

  private maybeRequestOlder() {
    if (this.destroyed || this.loadingOlder || this.historyComplete || this.needsInitialRange || !this.data.length) return;
    if (Date.now() < this.olderRetryAt) return;
    const range = this.chart.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const info = this.candles.barsInLogicalRange(range);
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
   * Mantiene en pantalla las mismas velas que había antes.
   */
  prependHistory(older: Candle[], gen: number) {
    if (this.destroyed || gen !== this.gen) return;
    this.loadingOlder = false;
    this.olderFailures = 0;
    if (older.length < OLDER_PAGE) this.historyComplete = true;
    const first = this.data[0]?.time ?? Infinity;
    const add = older.filter((c) => c.time < first);
    if (!add.length) {
      this.historyComplete = true;
      return;
    }
    const ts = this.chart.timeScale();
    const before = ts.getVisibleLogicalRange();
    // Aplicar antes lo pendiente en vivo para no perderlo con el setData.
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    if (this.pending.size) this.flush();
    this.data = [...add, ...this.data];
    this.resetTimeMap();
    this.candles.setData(this.data.map((c) => this.candleBar(c)));
    this.volume.setData(this.data.map((c) => this.volumeBar(c)));
    this.lastChartTime = this.toChart(this.data.at(-1)!.time);
    this.barCount = this.data.length;
    const after = ts.getVisibleLogicalRange();
    // Si lwc no ha compensado las barras añadidas por la izquierda, se desplaza a mano.
    if (before && after && Math.abs(after.from - before.from) < 0.5) {
      ts.setVisibleLogicalRange({ from: before.from + add.length, to: before.to + add.length });
    }
  }

  /** Fallo al pedir histórico: permitir reintentar en el siguiente desplazamiento. */
  olderFailed(gen: number) {
    if (gen !== this.gen) return;
    this.loadingOlder = false;
    // Sin esto, cada fotograma del arrastre lanzaría otra petición (y Binance acabaría bloqueando la IP).
    this.olderFailures++;
    this.olderRetryAt = Date.now() + Math.min(30_000, 2000 * 2 ** (this.olderFailures - 1));
  }

  /**
   * Encuadre inicial: las últimas velas a ~9 px cada una (≈40 en móvil, hasta 160 en escritorio).
   * Si el gráfico aún no tiene ancho (pestaña oculta, panel plegado) se aplaza hasta que lo tenga.
   */
  private applyInitialRange() {
    if (this.destroyed || !this.needsInitialRange || !this.barCount) return;
    // Ancho real del área de velas según lwc (su propio autoSize puede ir un fotograma por detrás).
    const width = this.chart.timeScale().width();
    if (width === 0) return;
    this.needsInitialRange = false;
    const bars = Math.max(30, Math.min(160, Math.round(width / 9)));
    const n = this.barCount;
    this.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - bars), to: n + 5 });
  }

  /** Encola velas en vivo; se pintan juntas en el siguiente fotograma. */
  push(candles: Candle[]) {
    if (this.destroyed) return;
    for (const c of candles) this.pending.set(c.time, c);
    if (this.frame === null && this.active) this.frame = requestAnimationFrame(this.flush);
  }

  private flush = () => {
    this.frame = null;
    if (this.destroyed) return;
    const items = [...this.pending.values()].sort((a, b) => a.time - b.time);
    this.pending.clear();
    for (const c of items) {
      const t = this.toChart(c.time);
      if (t < this.lastChartTime) continue; // lwc solo admite actualizar la última vela o añadir
      this.candles.update(this.candleBar(c));
      this.volume.update(this.volumeBar(c));
      if (t > this.lastChartTime) {
        this.data.push(c);
        this.barCount++;
      } else {
        this.data[this.data.length - 1] = c;
      }
      this.lastChartTime = t;
    }
  };

  scrollToNow() {
    if (!this.destroyed) this.chart.timeScale().scrollToRealTime();
  }

  /** Reaplica todos los colores tras cambiar de tema (incluidas las barras de volumen). */
  refreshTheme() {
    if (this.destroyed) return;
    this.colors = readChartColors();
    const c = this.colors;
    this.chart.applyOptions({
      layout: { background: { type: ColorType.Solid, color: c.bg }, textColor: c.textMuted },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      crosshair: {
        vertLine: { color: c.crosshair, labelBackgroundColor: c.accent },
        horzLine: { color: c.crosshair, labelBackgroundColor: c.accent },
      },
    });
    this.candles.applyOptions({
      upColor: c.up,
      downColor: c.down,
      wickUpColor: c.up,
      wickDownColor: c.down,
      priceLineColor: c.accent,
    });
    this.volume.setData(this.data.map((d) => this.volumeBar(d)));
  }

  destroy() {
    this.destroyed = true;
    this.resizeObserver.disconnect();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
    this.chart.remove();
  }
}
