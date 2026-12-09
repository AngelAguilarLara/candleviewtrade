import { formatPrice } from './format/price';
import type { GlossaryId } from './glossary';
import type { SignalReport } from './signals';
import { formatCandleTime } from './format/date';
import { isDailyOrMore, timeframeText, type Candle, type Timeframe } from './types';
import { S as SHAPE, type ShapeHit, type ShapeId } from './candleShapes';

/**
 * Práctica de las micro-lecciones con el gráfico que se está viendo: la misma clase de pregunta
 * que la lección, pero con los datos reales de ahora. Las respuestas salen de la MISMA lectura que
 * muestra el panel "Lectura" (mismos cortes), para no contradecirla.
 */
export interface Practice {
  question: string;
  options: { label: string; correct: boolean }[];
  /** Qué dicen los datos (se muestra tras responder). */
  explain: string;
  glossary?: GlossaryId;
  /** Velas reales para dibujar con la pregunta; `mark`: las de la pregunta (índices en `list`). */
  candles?: { list: Candle[]; mark: number[] };
  /** «Ver en el gráfico» (tras responder): vela que empieza en `time` (UTC) y el nombre de la marca. */
  focus?: { time: number; label: string };
}

export interface PracticeData {
  /** "SOL/USDT", "Apple"… */
  market: string;
  report: SignalReport;
  precision: number;
}

const nf1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Valor del RSI sin que el redondeo lo ponga justo en un corte ("70" estando en 69,6). */
function rsiText(v: number, cuts: readonly number[]): string {
  return cuts.includes(Math.round(v)) && Math.round(v) !== v ? nf1.format(v) : nf0.format(v);
}

const nf2 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
/** Veces lo habitual sin que el redondeo lo ponga justo en un corte ("1,5" siendo 1,46). */
function rvolText(v: number, cuts: readonly number[]): string {
  const r = Math.round(v * 10) / 10;
  return cuts.includes(r) && r !== v ? nf2.format(v) : nf1.format(v);
}

/**
 * Las lecciones con práctica. Sin práctica: temporalidad (su lección va de la "lupa", no del tamaño del
 * movimiento) y riesgo (no hay un dato que mirar).
 */
export const PRACTICE_LESSONS = [
  'vela',
  'tendencia',
  'rsi',
  'volumen',
  'cuerpo-mechas',
  'doji',
  'martillo-estrella',
  'patrones',
] as const;

const pct = (v: number) => nf0.format(Math.round(v * 100));
const noisyShapes = (tf: Timeframe) =>
  tf === '1m' || tf === '5m'
    ? ` Ojo: en velas de ${tf === '1m' ? '1 minuto' : '5 minutos'} estas formas salen a montones y casi nunca significan nada.`
    : '';

const NAME: Partial<Record<ShapeId, string>> = {
  martillo: 'Martillo',
  colgado: 'Hombre colgado',
  estrella: 'Estrella fugaz',
  invertido: 'Martillo invertido',
};

/** La forma con nombre más reciente de las pedidas. */
function lastShape(report: SignalReport, shapes: readonly ShapeId[]): ShapeHit | null {
  for (let i = report.shapes.length - 1; i >= 0; i--)
    if (shapes.includes(report.shapes[i].shape)) return report.shapes[i];
  return null;
}

/** ¿El cuerpo de `c` (de apertura a cierre) cubre entero el de `p`? */
function bodyCovers(c: Candle, p: Candle): boolean {
  return (
    Math.max(c.open, c.close) >= Math.max(p.open, p.close) && Math.min(c.open, c.close) <= Math.min(p.open, p.close)
  );
}

/** La vela (por tiempo) con algunas de antes para el dibujo; null si ya no está en `recent`. */
function around(
  report: SignalReport,
  time: number,
  marked: number,
): { list: Candle[]; mark: number[]; c: Candle; p: Candle } | null {
  const r = report.recent;
  const j = r.findIndex((c) => c.time === time);
  if (j < 1) return null;
  const from = Math.max(0, j - 7);
  const list = r.slice(from, j + 1);
  const end = list.length - 1;
  return { list, mark: Array.from({ length: marked }, (_, i) => end - marked + 1 + i), c: r[j], p: r[j - 1] };
}

/** Pregunta de práctica para una lección, o null si ahora no hay datos para hacerla. */
export function practiceFor(lessonId: string, d: PracticeData): Practice | null {
  const { report, market } = d;
  const tf = timeframeText(report.timeframe);
  const reading = (id: string) => report.readings.find((r) => r.id === id) ?? null;

  switch (lessonId) {
    case 'vela': {
      const c = report.last;
      const when = formatCandleTime(c.time, isDailyOrMore(report.timeframe));
      const o = formatPrice(c.open, d.precision);
      const cl = formatPrice(c.close, d.precision);
      // Igual a la vista (con los decimales que se muestran): "casi igual".
      const at = o === cl ? 'flat' : c.close > c.open ? 'up' : 'down';
      return {
        question: `Fíjate en la última vela de ${market} que ya terminó (velas de ${tf}, la de ${when}). ¿Subió o bajó?`,
        options: [
          { label: 'Subió: cerró más alto de lo que abrió', correct: at === 'up' },
          { label: 'Bajó: cerró más bajo de lo que abrió', correct: at === 'down' },
          { label: 'Acabó prácticamente igual', correct: at === 'flat' },
        ],
        explain:
          at === 'flat'
            ? `Abrió a ${o} y cerró a ${cl}: terminó igual que empezó. En el gráfico se ve como una vela muy fina, casi una raya.`
            : `Abrió a ${o} y cerró a ${cl}: ${at === 'up' ? 'subió' : 'bajó'}. Su color en el gráfico lo dice de un vistazo.`,
        glossary: 'vela',
      };
    }
    case 'tendencia': {
      const r = reading('trend');
      if (!r) return null;
      return {
        question: `Mirando las medias de ${market} (velas de ${tf}), ¿hacia dónde va el precio de fondo?`,
        options: [
          { label: 'Hacia arriba', correct: r.lean === 'up' },
          { label: 'Hacia abajo', correct: r.lean === 'down' },
          { label: 'De lado, sin una dirección clara', correct: r.lean === 'neutral' },
        ],
        explain: `${r.headline}. ${r.why}`,
        glossary: 'tendencia',
      };
    }
    case 'rsi': {
      const r = reading('rsi');
      const z = r?.zone;
      if (!r || !z) return null;
      const [lo, hi] = z.cuts;
      const v = rsiText(z.num, z.cuts);
      const where =
        z.at === 'high'
          ? `por encima de ${hi}: sobrecompra`
          : z.at === 'low'
            ? `por debajo de ${lo}: sobreventa`
            : `entre ${lo} y ${hi}: zona media`;
      const cutsNote =
        lo !== 30 || hi !== 70
          ? ` Con la tendencia actual la app usa ${lo} y ${hi} como límites (en tendencias fuertes el RSI se queda en los extremos más tiempo).`
          : '';
      return {
        question: `El RSI de ${market} (velas de ${tf}) está en ${v}. ¿En qué zona está?`,
        options: [
          { label: 'Sobrecompra: ha subido muy deprisa', correct: z.at === 'high' },
          { label: 'Zona media: nada extremo', correct: z.at === 'mid' },
          { label: 'Sobreventa: ha bajado muy deprisa', correct: z.at === 'low' },
        ],
        explain: `Está en ${v}, ${where}.${cutsNote}${r.lean !== 'neutral' && z.at === 'mid' ? ` La lectura lo destaca por otra razón: ${lower(r.headline)}.` : ''}`,
        glossary: 'rsi',
      };
    }
    case 'volumen': {
      const z = reading('volume')?.zone;
      if (!z) return null;
      const [lo, hi] = z.cuts;
      const noisyNote =
        hi !== 1.5
          ? ` En velas tan cortas hay mucho ruido, así que la app pide ${nf1.format(hi)} veces lo normal para hablar de "mucha".`
          : '';
      return {
        question: `En la última vela cerrada de ${market} (velas de ${tf}) se negoció ${rvolText(z.num, z.cuts)} veces lo habitual. ¿Cómo fue esa actividad?`,
        options: [
          { label: 'Mucho más de lo normal', correct: z.at === 'high' },
          { label: 'Más o menos normal', correct: z.at === 'mid' },
          { label: 'Menos de lo normal', correct: z.at === 'low' },
        ],
        explain: `La app habla de mucha actividad desde ${nf1.format(hi)} veces lo habitual y de poca por debajo de ${nf1.format(lo)}.${noisyNote}`,
        glossary: 'volumen',
      };
    }
    case 'cuerpo-mechas': {
      const r = report.recent;
      const bs = report.lastBody;
      const ctx = bs && r.length && around(report, r[r.length - 1].time, 1);
      if (!bs || !ctx) return null;
      const when = formatCandleTime(ctx.c.time, isDailyOrMore(report.timeframe));
      return {
        question: `Esta es la última vela cerrada de ${market} (velas de ${tf}, la de ${when}), con las anteriores. ¿Cómo es su cuerpo?`,
        options: [
          { label: 'Grande: mucho más largo que el de las anteriores', correct: bs.size === 'grande' },
          { label: 'Normal: parecido al de las anteriores', correct: bs.size === 'normal' },
          { label: 'Pequeño: mucho más corto que el de las anteriores', correct: bs.size === 'pequeño' },
        ],
        explain:
          `Su cuerpo mide ${nf2.format(bs.bodyX)} veces el cuerpo medio de las ${SHAPE.lookback} velas anteriores. ` +
          `La app lo llama grande desde ${nf1.format(SHAPE.bigBodyX)} veces y pequeño hasta ${nf1.format(SHAPE.smallBodyX)}.` +
          noisyShapes(report.timeframe),
        glossary: 'formas-vela',
        candles: { list: ctx.list, mark: ctx.mark },
        focus: {
          time: ctx.c.time,
          label: bs.size === 'grande' ? 'Cuerpo grande' : bs.size === 'pequeño' ? 'Cuerpo pequeño' : 'Esta vela',
        },
      };
    }
    case 'doji': {
      const h = lastShape(report, ['doji']);
      const ctx = h && around(report, h.time, 1);
      if (!h || !ctx) return null;
      const when = formatCandleTime(h.time, isDailyOrMore(report.timeframe));
      const context =
        h.prior === 'flat'
          ? ' Antes el precio iba más bien de lado: ahí un doji apenas dice nada.'
          : ` Venía de una ${h.prior === 'up' ? 'subida' : 'bajada'}: se suele decir que el empuje se cansa, pero muchas veces el precio sigue igual.`;
      return {
        question: `Esta vela de ${market} (velas de ${tf}, la de ${when}) está marcada en el dibujo. ¿Qué forma tiene?`,
        options: [
          { label: 'Cuerpo grande: un lado mandó todo el rato', correct: false },
          { label: 'Doji: abrió y cerró casi al mismo precio', correct: true },
          bodyCovers(ctx.c, ctx.p)
            ? { label: 'Martillo: mecha larga solo abajo, tras una caída', correct: false }
            : { label: 'Envolvente: su cuerpo tapa entero el cuerpo de la vela de antes', correct: false },
        ],
        explain:
          `Su cuerpo es solo el ${pct(h.bodyPct)} % de todo su recorrido (de mínimo a máximo); en las ${SHAPE.lookback} anteriores era de media el ${pct(h.avgBodyPct)} %.` +
          context +
          noisyShapes(report.timeframe),
        glossary: 'doji',
        candles: { list: ctx.list, mark: ctx.mark },
        focus: { time: h.time, label: 'Doji' },
      };
    }
    case 'martillo-estrella': {
      const h = lastShape(report, ['martillo', 'colgado', 'estrella', 'invertido']);
      const ctx = h && around(report, h.time, 1);
      if (!h || !ctx) return null;
      const when = formatCandleTime(h.time, isDailyOrMore(report.timeframe));
      const lowerWick = h.shape === 'martillo' || h.shape === 'colgado';
      const explain: Record<string, string> = {
        martillo:
          'Mecha larga abajo y cuerpo pequeño arriba, después de una caída: martillo. El precio bajó mucho en ese rato y volvió a subir antes de cerrar.',
        colgado:
          'Tiene la forma del martillo (mecha larga abajo), pero después de una subida: por eso se llama hombre colgado.',
        estrella:
          'Mecha larga arriba y cuerpo pequeño abajo, después de una subida: estrella fugaz. El precio subió mucho en ese rato y volvió a bajar antes de cerrar.',
        invertido:
          'Tiene la forma de la estrella fugaz (mecha larga arriba), pero después de una caída: por eso se llama martillo invertido.',
      };
      return {
        question: `Antes de esta vela de ${market} (velas de ${tf}, la de ${when}) el precio venía ${h.prior === 'down' ? 'bajando' : 'subiendo'}. ¿Cómo se llama esta forma?`,
        options: [
          { label: 'Martillo', correct: h.shape === 'martillo' },
          { label: 'Estrella fugaz', correct: h.shape === 'estrella' },
          lowerWick
            ? { label: 'Hombre colgado', correct: h.shape === 'colgado' }
            : { label: 'Martillo invertido', correct: h.shape === 'invertido' },
        ],
        explain: `${explain[h.shape]} Se suele decir que avisa de un giro, pero muchas veces el precio sigue igual.${noisyShapes(report.timeframe)}`,
        glossary: 'martillo',
        candles: { list: ctx.list, mark: ctx.mark },
        focus: { time: h.time, label: NAME[h.shape] ?? 'Esta vela' },
      };
    }
    case 'patrones': {
      const h = lastShape(report, ['envolvente-sube', 'envolvente-baja']);
      const ctx = h && around(report, h.time, 2);
      if (!h || !ctx) return null;
      const when = formatCandleTime(h.time, isDailyOrMore(report.timeframe));
      const up = h.shape === 'envolvente-sube';
      const x = Math.abs(ctx.c.close - ctx.c.open) / Math.abs(ctx.p.close - ctx.p.open);
      return {
        question: `Mira las dos velas marcadas de ${market} (velas de ${tf}; la segunda es la de ${when}). ¿Qué forman?`,
        options: [
          { label: 'Una envolvente de subida', correct: up },
          { label: 'Una envolvente de bajada', correct: !up },
          { label: 'Dos doji seguidos', correct: false },
        ],
        explain:
          `La segunda es de color contrario y su cuerpo (${nf1.format(x)} veces el de la primera) tapa entero el cuerpo de la primera. ` +
          `Venía de una ${up ? 'bajada' : 'subida'}, así que es una envolvente de ${up ? 'subida' : 'bajada'}. ` +
          'Varios estudios no encontraron ventaja en operar con ella.' +
          noisyShapes(report.timeframe),
        glossary: 'envolvente',
        candles: { list: ctx.list, mark: ctx.mark },
        focus: { time: h.time, label: up ? 'Envolvente de subida' : 'Envolvente de bajada' },
      };
    }
    default:
      return null;
  }
}
