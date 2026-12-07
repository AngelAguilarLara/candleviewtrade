import { formatPrice } from './format/price';
import type { GlossaryId } from './glossary';
import type { SignalReport } from './signals';
import { formatCandleTime } from './format/date';
import { isDailyOrMore, timeframeText } from './types';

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
export const PRACTICE_LESSONS = ['vela', 'tendencia', 'rsi', 'volumen'] as const;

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
      const where = z.at === 'high' ? `por encima de ${hi}: sobrecompra` : z.at === 'low' ? `por debajo de ${lo}: sobreventa` : `entre ${lo} y ${hi}: zona media`;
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
        hi !== 1.5 ? ` En velas tan cortas hay mucho ruido, así que la app pide ${nf1.format(hi)} veces lo normal para hablar de "mucha".` : '';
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
    default:
      return null;
  }
}
