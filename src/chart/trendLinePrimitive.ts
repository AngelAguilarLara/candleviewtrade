import type {
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  Time,
} from 'lightweight-charts';

/**
 * Dibuja las líneas inclinadas del usuario sobre el panel del precio. Solo la usa chartController (el
 * único que toca lightweight-charts): él calcula los píxeles (`compute`) y esto solo los pinta.
 * No cuenta para la escala de precios (sin `autoscaleInfo`): una línea muy empinada no aplasta las velas.
 */

export interface TrendSeg {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Hasta dónde llega la prolongación punteada (borde derecho), o null. */
  ext: { x: number; y: number } | null;
  color: string;
  width: number;
  /** Elegida: se marcan sus extremos con un círculo. */
  handles: boolean;
}

export interface TrendDot {
  x: number;
  y: number;
  color: string;
}

type Draw = IPrimitivePaneRenderer['draw'];
type Target = Parameters<Draw>[0];

export class TrendLinesPrimitive implements ISeriesPrimitive<Time> {
  private segs: TrendSeg[] = [];
  private dots: TrendDot[] = [];
  private requestUpdate: (() => void) | null = null;
  private readonly renderer: IPrimitivePaneRenderer = { draw: (t: Target) => this.draw(t) };
  private readonly view: IPrimitivePaneView = { renderer: () => this.renderer, zOrder: () => 'top' };
  private readonly views = [this.view];

  /** `compute`: píxeles de cada línea y del punto a medio poner, con la vista de ahora. */
  constructor(private readonly compute: () => { segs: TrendSeg[]; dots: TrendDot[] }) {}

  attached(p: SeriesAttachedParameter<Time>) {
    this.requestUpdate = p.requestUpdate;
  }

  detached() {
    this.requestUpdate = null;
  }

  /** lightweight-charts la llama al desplazar, ampliar, cambiar la escala o llegar datos. */
  updateAllViews() {
    const r = this.compute();
    this.segs = r.segs;
    this.dots = r.dots;
  }

  paneViews() {
    return this.views;
  }

  /** Las líneas o la elegida cambiaron (fuera de lightweight-charts): repintar. */
  refresh() {
    this.requestUpdate?.();
  }

  /** Lo último pintado, en píxeles CSS (para elegir la línea tocada y para comprobarlo en desarrollo). */
  get painted(): readonly TrendSeg[] {
    return this.segs;
  }

  private draw(target: Target) {
    target.useBitmapCoordinateSpace(({ context: ctx, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      const pr = Math.max(hr, vr);
      for (const s of this.segs) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(1, Math.round(s.width * pr));
        ctx.lineCap = 'round';
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(s.x1 * hr, s.y1 * vr);
        ctx.lineTo(s.x2 * hr, s.y2 * vr);
        ctx.stroke();
        if (s.ext) {
          // La prolongación: punteada y más tenue (es solo el dibujo alargado, no una predicción).
          ctx.globalAlpha = 0.6;
          ctx.setLineDash([4 * pr, 4 * pr]);
          ctx.beginPath();
          ctx.moveTo(s.x2 * hr, s.y2 * vr);
          ctx.lineTo(s.ext.x * hr, s.ext.y * vr);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
        if (s.handles)
          for (const [x, y] of [
            [s.x1, s.y1],
            [s.x2, s.y2],
          ])
            this.circle(ctx, x * hr, y * vr, 5 * pr, s.color);
      }
      for (const d of this.dots) this.circle(ctx, d.x * hr, d.y * vr, 6 * pr, d.color);
    });
  }

  private circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
