import { ColorType, createChart, LineSeries, LineStyle, type IChartApi, type ISeriesApi, type Time, type UTCTimestamp } from 'lightweight-charts';
import type { ComparePoint } from '../core/compare';
import { formatChartTime, formatTickMark } from '../core/format/date';
import { formatPercent } from '../core/format/price';
import { toChartTime } from '../core/time';
import { readChartColors } from './theme';

export interface CompareLine {
  id: string;
  /** Variable CSS del color ("--ind-ema"). */
  colorVar: string;
  points: ComparePoint[];
}

/**
 * Gráfico de "Comparar": una línea por mercado, en % desde el inicio del periodo. Igual que `ChartController`,
 * es el único sitio (junto a él) que toca lightweight-charts; la hoja de React solo le pasa los datos.
 */
export class CompareChart {
  private chart: IChartApi;
  private series = new Map<string, ISeriesApi<'Line'>>();
  private zero: ISeriesApi<'Line'> | null = null;
  private dailyOrMore = false;

  constructor(container: HTMLElement) {
    const c = readChartColors();
    this.chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: c.bg },
        textColor: c.textMuted,
        fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        fontSize: 11,
        attributionLogo: true,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: c.grid } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.1, bottom: 0.1 } },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
        tickMarkFormatter: (time: Time, type: number) => formatTickMark(time as number, type),
      },
      crosshair: { vertLine: { labelBackgroundColor: c.accent }, horzLine: { labelBackgroundColor: c.accent } },
      localization: {
        locale: 'es-ES',
        timeFormatter: (time: Time) => formatChartTime(time as number, this.dailyOrMore),
        priceFormatter: (v: number) => formatPercent(v),
      },
      // Es un gráfico para mirar de un vistazo: sin arrastrar ni hacer zoom (en el móvil movería la hoja).
      handleScroll: false,
      handleScale: false,
    });
  }

  setLines(lines: CompareLine[], dailyOrMore: boolean): void {
    this.dailyOrMore = dailyOrMore;
    const css = getComputedStyle(document.documentElement);
    const keep = new Set(lines.map((l) => l.id));
    for (const [id, s] of this.series) {
      if (!keep.has(id)) {
        this.chart.removeSeries(s);
        this.series.delete(id);
      }
    }
    let first: ComparePoint[] = [];
    for (const l of lines) {
      let s = this.series.get(l.id);
      const color = css.getPropertyValue(l.colorVar).trim() || '#888';
      if (!s) {
        s = this.chart.addSeries(LineSeries, { lineWidth: 2, priceLineVisible: false, lastValueVisible: true, color });
        this.series.set(l.id, s);
      } else s.applyOptions({ color });
      s.setData(l.points.map((p) => ({ time: toChartTime(p.time) as UTCTimestamp, value: p.pct })));
      if (!first.length) first = l.points;
    }
    // Línea del 0 %: "donde empezaron todas".
    if (!this.zero) {
      this.zero = this.chart.addSeries(LineSeries, {
        color: readChartColors().textMuted,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
    }
    this.zero.setData(first.map((p) => ({ time: toChartTime(p.time) as UTCTimestamp, value: 0 })));
    this.chart.timeScale().fitContent();
  }

  destroy(): void {
    this.chart.remove();
  }
}
