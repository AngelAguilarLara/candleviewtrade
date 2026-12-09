import type { Candle, Timeframe } from './types';
import { timeframeSeconds } from './types';
import {
  MacdCalc,
  RsiCalc,
  fillAtr,
  fillBollinger,
  fillEma,
  fillSma,
  type BollingerOut,
  type Series,
} from './indicators';
import type { GlossaryId } from './glossary';
import { moveContext, type MoveContext } from './moveContext';
import { bodySize, findShapes, S as SHAPE, type BodySize, type ShapeHit } from './candleShapes';

/**
 * Lectura educativa de los indicadores (requisito "Público" de CLAUDE.md). Pura y sin React.
 *
 * - Solo recibe velas CERRADAS (ver core/candleClosed.ts): la lectura no cambia con cada tick.
 * - Describe lo que muestran los indicadores y por qué se suele interpretar así, con sus límites.
 *   Nunca dice "compra" ni "vende", ni da porcentajes de acierto.
 * - Los umbrales de tendencia van en unidades de ATR (cuánto se mueve normalmente) para que valgan
 *   igual en 1 minuto que en 1 semana. Ver docs/investigacion/senales-tecnicas.md.
 */

export type Lean = 'up' | 'down' | 'neutral';
export type ReadingId = 'trend' | 'average' | 'momentum' | 'rsi' | 'bands' | 'volume';

export interface Reading {
  id: ReadingId;
  lean: Lean;
  /** Nombre técnico (se muestra en gris, secundario). */
  indicator: string;
  /** Titular en llano, sin nombres de indicador. */
  headline: string;
  /** Por qué se suele interpretar así. */
  why: string;
  /** Cuándo falla. */
  caveat: string;
  /** Valor del indicador en texto ("72", "×2,1"). */
  value?: string;
  /**
   * RSI y volumen: en qué zona está el valor con los mismos cortes que usa el titular
   * (`cuts` = [bajo, alto]). Lo usa la práctica de las lecciones para no contradecir a la lectura.
   */
  zone?: { at: 'low' | 'mid' | 'high'; num: number; cuts: [number, number] };
  glossary: GlossaryId;
}

export type SummaryLean = 'up' | 'down' | 'mixed' | 'none';

export interface SignalReport {
  /** Inicio (s UTC) de la vela cerrada que se ha leído. */
  asOf: number;
  /** Esa misma vela (la práctica de las lecciones pregunta por ella). */
  last: Candle;
  timeframe: Timeframe;
  /** Velas cerradas usadas. */
  bars: number;
  summary: { lean: SummaryLean; slight: boolean; title: string; detail: string };
  readings: Reading[];
  /** Lecturas que no se pueden calcular aún (faltan velas o datos). */
  /** Lecturas que no se pueden hacer y por qué ('bars': faltan velas; 'novolume': hay velas sin volumen). */
  unavailable: { id: ReadingId; indicator: string; reason: 'bars' | 'novolume' }[];
  /** Avisos de contexto: ruido en 1m/5m, poca historia… */
  notes: string[];
  /** ¿Es normal el movimiento de la última vela? (null con poca historia). */
  move: MoveContext | null;
  /** Formas de vela con nombre en las últimas velas cerradas (práctica de «Leer velas»). */
  shapes: ShapeHit[];
  /** Últimas velas cerradas (las de `shapes` y algunas antes), para dibujarlas en la práctica. */
  recent: Candle[];
  /** Tamaño del cuerpo de la última vela cerrada frente a las anteriores (null: no se puede leer). */
  lastBody: { size: BodySize; bodyX: number } | null;
}

/** Umbrales (exportados para los tests y para documentarlos en un solo sitio). */
export const T = {
  maxBars: 1000,
  rsiHigh: 70,
  rsiLow: 30,
  rsiHighTrend: 80,
  rsiLowTrend: 20,
  /** Pendiente de la SMA 50 en 10 velas, medida en ATR, para hablar de tendencia. */
  trendSlopeAtr: 0.5,
  slopeLookback: 10,
  /** Banda neutra alrededor de la EMA 20, en ATR. */
  emaBandAtr: 0.1,
  crossRecent: 5,
  macdRecent: 3,
  macdRecentDaily: 5,
  rsiRecent: 3,
  bbTouchHigh: 0.95,
  bbTouchLow: 0.05,
  squeezeLookback: 120,
  rvolHigh: 1.5,
  rvolHighNoisy: 2,
  rvolLow: 0.7,
  volLookback: 20,
  fewBars: 100,
} as const;

/** Velas mínimas para cada lectura. */
export const MIN_BARS: Record<ReadingId, number> = {
  trend: 61,
  average: 60,
  momentum: 60,
  rsi: 30,
  bands: 20,
  volume: 21,
};

const INDICATOR: Record<ReadingId, string> = {
  trend: 'Tendencia · media de 50 velas',
  average: 'Media rápida y media lenta (20 y 50 velas)',
  momentum: 'Impulso · MACD',
  rsi: 'Fuerza del movimiento · RSI',
  bands: 'Rango habitual · Bandas de Bollinger',
  volume: 'Volumen',
};

const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const NOISY: ReadonlySet<Timeframe> = new Set(['1m', '5m']);

function velas(n: number): string {
  return n === 1 ? 'la última vela' : `las últimas ${n} velas`;
}

/** "hace 2 velas" / "en la última vela". */
function ago(k: number, j: number): string {
  const d = k - j;
  return d === 0 ? 'en la última vela' : d === 1 ? 'hace 1 vela' : `hace ${d} velas`;
}

type Trend = 'up' | 'down' | 'flat';

/**
 * Tolerancia relativa al precio: con series planas (monedas estables, valores suspendidos) las
 * cuentas en coma flotante dan restos como 1e-15 que no deben leerse como "sube" o "baja".
 */
const flatEps = (price: number) => 1e-9 * Math.abs(price);
/** Signo con tolerancia: 0 si |v| es despreciable frente al precio. */
const sgn = (v: number, price: number) => (Math.abs(v) <= flatEps(price) ? 0 : v > 0 ? 1 : -1);

interface Calc {
  c: number[];
  k: number;
  atr: Series;
  ema: Series;
  sma: Series;
  bb: BollingerOut;
  rsi: Series;
  macd: MacdCalc;
}

function rawTrend(x: Calc, i: number): Trend | null {
  const s = x.sma[i];
  const s0 = x.sma[i - T.slopeLookback];
  const a = x.atr[i];
  if (s === undefined || s0 === undefined || a === undefined) return null;
  // Sin volatilidad (serie plana): de lado, no "faltan velas".
  if (a <= flatEps(x.c[i])) return 'flat';
  const slope = (s - s0) / a;
  if (x.c[i] > s && slope >= T.trendSlopeAtr) return 'up';
  if (x.c[i] < s && slope <= -T.trendSlopeAtr) return 'down';
  return 'flat';
}

/** Tendencia con histéresis: solo cuenta si se cumple en las dos últimas velas cerradas. */
function trendOf(x: Calc): Trend | null {
  const now = rawTrend(x, x.k);
  const prev = rawTrend(x, x.k - 1);
  if (now === null || prev === null) return null;
  return prev === now ? now : 'flat';
}

function readTrend(trend: Trend): Reading {
  const base = { id: 'trend' as const, indicator: INDICATOR.trend, glossary: 'tendencia' as const };
  const caveat = 'Las tendencias se acaban, a menudo sin avisar, y esta lectura siempre llega tarde a los cambios.';
  if (trend === 'up')
    return {
      ...base,
      lean: 'up',
      headline: 'El precio lleva un tiempo subiendo',
      why: 'Va por encima de su media de las últimas 50 velas y esa media apunta hacia arriba con claridad.',
      caveat,
    };
  if (trend === 'down')
    return {
      ...base,
      lean: 'down',
      headline: 'El precio lleva un tiempo bajando',
      why: 'Va por debajo de su media de las últimas 50 velas y esa media apunta hacia abajo con claridad.',
      caveat,
    };
  return {
    ...base,
    lean: 'neutral',
    headline: 'El precio va de lado, sin una dirección clara',
    why: 'Su media de las últimas 50 velas está casi plana, o el precio la está cruzando.',
    caveat: 'Cuando el precio va de lado, las demás lecturas dan muchas falsas alarmas.',
  };
}

function readAverage(x: Calc): Reading {
  const { k, c, ema, sma, atr } = x;
  const base = { id: 'average' as const, indicator: INDICATOR.average, glossary: 'cruce-medias' as const };
  const caveat =
    'Las medias van con retraso y, cuando el precio va de lado, se cruzan una y otra vez sin que pase nada.';
  // Cruce reciente de la media rápida (20) sobre la lenta (50).
  for (let j = k; j > k - T.crossRecent && j > 0; j--) {
    const d = sgn(ema[j]! - sma[j]!, c[j]);
    const d0 = sgn(ema[j - 1]! - sma[j - 1]!, c[j - 1]);
    if (d0 <= 0 && d > 0)
      return {
        ...base,
        lean: 'up',
        headline: `La media rápida ha cruzado hacia arriba a la lenta (${ago(k, j)})`,
        why: 'El precio de las últimas velas sube más deprisa que el de antes: hay quien lo lee como el inicio de una subida.',
        caveat,
      };
    if (d0 >= 0 && d < 0)
      return {
        ...base,
        lean: 'down',
        headline: `La media rápida ha cruzado hacia abajo a la lenta (${ago(k, j)})`,
        why: 'El precio de las últimas velas baja más deprisa que el de antes: hay quien lo lee como el inicio de una bajada.',
        caveat,
      };
  }
  const band = Math.max(T.emaBandAtr * atr[k]!, flatEps(c[k]));
  const diff = c[k] - ema[k]!;
  if (diff > band)
    return {
      ...base,
      indicator: 'Media rápida (20 velas)',
      glossary: 'media-movil',
      lean: 'up',
      headline: 'El precio va por encima de su media reciente',
      why: 'Cierra por encima de la media de las últimas 20 velas: últimamente ha predominado la subida.',
      caveat,
    };
  if (diff < -band)
    return {
      ...base,
      indicator: 'Media rápida (20 velas)',
      glossary: 'media-movil',
      lean: 'down',
      headline: 'El precio va por debajo de su media reciente',
      why: 'Cierra por debajo de la media de las últimas 20 velas: últimamente ha predominado la bajada.',
      caveat,
    };
  return {
    ...base,
    indicator: 'Media rápida (20 velas)',
    glossary: 'media-movil',
    lean: 'neutral',
    headline: 'El precio está pegado a su media reciente',
    why: 'Cierra prácticamente en la media de las últimas 20 velas: ni sube ni baja con claridad.',
    caveat,
  };
}

function readMomentum(x: Calc, timeframe: Timeframe): Reading {
  const { k } = x;
  const { macd, hist } = x.macd;
  const base = { id: 'momentum' as const, indicator: INDICATOR.momentum, glossary: 'macd' as const };
  const caveat =
    'Da muchas falsas alarmas: en estudios con criptomonedas, sus cruces acertaron más o menos como lanzar una moneda.';
  const recent = timeframeSeconds(timeframe) >= 86400 ? T.macdRecentDaily : T.macdRecent;
  for (let j = k; j > k - recent && j > 0; j--) {
    const hr = hist[j];
    const h0r = hist[j - 1];
    if (hr === undefined || h0r === undefined) break;
    const h = sgn(hr, x.c[j]);
    const h0 = sgn(h0r, x.c[j - 1]);
    if (h0 <= 0 && h > 0) {
      const weak = macd[j]! < 0;
      return {
        ...base,
        lean: 'up',
        headline: `El impulso ha girado a favor de la subida (${ago(k, j)})`,
        why: 'La media rápida empieza a separarse hacia arriba de la lenta: suele leerse como que el movimiento gana fuerza al alza.',
        caveat: weak ? `${caveat} Además ha ocurrido en zona negativa, que suele ser menos fiable.` : caveat,
      };
    }
    if (h0 >= 0 && h < 0) {
      const weak = macd[j]! > 0;
      return {
        ...base,
        lean: 'down',
        headline: `El impulso ha girado a favor de la bajada (${ago(k, j)})`,
        why: 'La media rápida empieza a separarse hacia abajo de la lenta: suele leerse como que el movimiento gana fuerza a la baja.',
        caveat: weak ? `${caveat} Además ha ocurrido en zona positiva, que suele ser menos fiable.` : caveat,
      };
    }
  }
  const h = hist[k]!;
  if (sgn(h, x.c[k]) === 0)
    return {
      ...base,
      lean: 'neutral',
      headline: 'El impulso es prácticamente nulo',
      why: 'Las dos medias del MACD están casi pegadas: el precio no se inclina hacia ningún lado.',
      caveat,
    };
  const h1 = hist[k - 1] ?? h;
  const h2 = hist[k - 2] ?? h1;
  const growing = Math.abs(h) > Math.abs(h1) && Math.abs(h1) > Math.abs(h2);
  const fading = Math.abs(h) < Math.abs(h1) && Math.abs(h1) < Math.abs(h2);
  const side = h > 0 ? 'la subida' : 'la bajada';
  if (fading)
    return {
      ...base,
      lean: 'neutral',
      headline: `El impulso a favor de ${side} se está debilitando`,
      why: 'Las barras del MACD se acortan desde hace varias velas: el movimiento pierde fuerza, aunque aún no ha girado.',
      caveat,
    };
  return {
    ...base,
    lean: h > 0 ? 'up' : h < 0 ? 'down' : 'neutral',
    headline: growing ? `El impulso a favor de ${side} se está reforzando` : `El impulso sigue a favor de ${side}`,
    why: growing
      ? 'Las barras del MACD crecen desde hace varias velas: el movimiento gana fuerza.'
      : `La media rápida sigue ${h > 0 ? 'por encima' : 'por debajo'} de la lenta.`,
    caveat,
  };
}

function readRsi(x: Calc, trend: Trend | null): Reading {
  const { k, rsi } = x;
  const r = rsi[k]!;
  const hi = trend === 'up' ? T.rsiHighTrend : T.rsiHigh;
  const lo = trend === 'down' ? T.rsiLowTrend : T.rsiLow;
  const zone = {
    at: r >= hi ? ('high' as const) : r <= lo ? ('low' as const) : ('mid' as const),
    num: r,
    cuts: [lo, hi] as [number, number],
  };
  const base = { id: 'rsi' as const, indicator: INDICATOR.rsi, glossary: 'rsi' as const, value: nf0.format(r), zone };
  const trendCaveat =
    'En tendencias fuertes puede quedarse en esa zona mucho tiempo mientras el precio sigue en la misma dirección.';
  // Salida reciente de una zona extrema (más informativo que estar dentro).
  for (let j = k; j > k - T.rsiRecent && j > 0; j--) {
    const a = rsi[j - 1];
    const b = rsi[j];
    if (a === undefined || b === undefined) break;
    if (a < lo && b >= lo && r < 50)
      return {
        ...base,
        lean: 'up',
        headline: `Acaba de salir de la zona de «sobreventa» (${ago(k, j)})`,
        why: 'Había bajado muy deprisa y ahora frena. Tras caídas muy rápidas a veces viene un rebote.',
        caveat: 'Muchas veces el rebote no llega o dura poco, y la bajada continúa.',
      };
    if (a > hi && b <= hi && r > 50)
      return {
        ...base,
        lean: 'down',
        headline: `Acaba de salir de la zona de «sobrecompra» (${ago(k, j)})`,
        why: 'Había subido muy deprisa y ahora frena. Tras subidas muy rápidas a veces viene una pausa o una bajada.',
        caveat: 'Muchas veces la pausa es breve y la subida continúa.',
      };
  }
  if (r >= hi)
    return {
      ...base,
      lean: 'down',
      headline: 'Ha subido muy deprisa últimamente («sobrecompra»)',
      why: `El RSI está en ${nf0.format(r)}, por encima de ${hi}. A veces, tras subidas tan rápidas, viene una pausa.`,
      caveat: trendCaveat,
    };
  if (r <= lo)
    return {
      ...base,
      lean: 'up',
      headline: 'Ha bajado muy deprisa últimamente («sobreventa»)',
      why: `El RSI está en ${nf0.format(r)}, por debajo de ${lo}. A veces, tras bajadas tan rápidas, viene un rebote.`,
      caveat: trendCaveat,
    };
  return {
    ...base,
    lean: 'neutral',
    headline:
      r >= 50
        ? 'Fuerza normal, algo más de subidas que de bajadas'
        : 'Fuerza normal, algo más de bajadas que de subidas',
    why: `El RSI está en ${nf0.format(r)}, entre ${lo} y ${hi}: no hay un movimiento extremo.`,
    caveat: 'En esta zona el RSI dice poco por sí solo.',
  };
}

interface BandsOut {
  reading: Reading;
  pb: number | null;
  squeeze: boolean;
}

function readBands(x: Calc, trend: Trend | null): BandsOut {
  const { k, c, bb } = x;
  const up = bb.upper[k]!;
  const lo = bb.lower[k]!;
  const mid = bb.mid[k]!;
  const base = { id: 'bands' as const, indicator: INDICATOR.bands, glossary: 'bollinger' as const };
  const width = (i: number) => {
    const u = bb.upper[i];
    const l = bb.lower[i];
    const m = bb.mid[i];
    return u === undefined || l === undefined || !m ? undefined : (u - l) / m;
  };
  let squeeze = false;
  if (k >= T.squeezeLookback + 20) {
    const w = width(k);
    squeeze = w !== undefined && w > 1e-9;
    for (let i = k - T.squeezeLookback; i < k && squeeze; i++) {
      const wi = width(i);
      if (wi !== undefined && wi < w!) squeeze = false;
    }
  }
  const range = up - lo;
  const pb = range > flatEps(mid) ? (c[k] - lo) / range : null;
  if (squeeze)
    return {
      squeeze,
      pb,
      reading: {
        ...base,
        lean: 'neutral',
        headline: 'El precio está inusualmente tranquilo',
        why: `Su rango habitual es el más estrecho de las últimas ${T.squeezeLookback} velas. Esa calma suele preceder a un movimiento fuerte…`,
        caveat: '…pero no dice si será hacia arriba o hacia abajo.',
      },
    };
  if (pb === null || !Number.isFinite(mid))
    return {
      squeeze,
      pb,
      reading: {
        ...base,
        lean: 'neutral',
        headline: 'El precio no se ha movido',
        why: 'Las últimas 20 velas están planas.',
        caveat: '',
      },
    };
  const outside = pb > 1 || pb < 0;
  const caveat =
    'Salir de su rango no quiere decir que se vaya a dar la vuelta: en tendencias fuertes puede ir pegado al borde mucho tiempo.';
  if (pb >= T.bbTouchHigh) {
    const inTrend = trend === 'up';
    return {
      squeeze,
      pb,
      reading: {
        ...base,
        lean: inTrend ? 'neutral' : 'down',
        headline: outside ? 'Ha cerrado por encima de su rango habitual' : 'Toca la parte alta de su rango habitual',
        why: inTrend
          ? 'Con el precio subiendo con fuerza, ir pegado a la parte alta es normal: no es una señal de giro.'
          : 'Es una zona poco habitual. A veces el precio vuelve después hacia el centro.',
        caveat,
      },
    };
  }
  if (pb <= T.bbTouchLow) {
    const inTrend = trend === 'down';
    return {
      squeeze,
      pb,
      reading: {
        ...base,
        lean: inTrend ? 'neutral' : 'up',
        headline: outside ? 'Ha cerrado por debajo de su rango habitual' : 'Toca la parte baja de su rango habitual',
        why: inTrend
          ? 'Con el precio bajando con fuerza, ir pegado a la parte baja es normal: no es una señal de giro.'
          : 'Es una zona poco habitual. A veces el precio vuelve después hacia el centro.',
        caveat,
      },
    };
  }
  return {
    squeeze,
    pb,
    reading: {
      ...base,
      lean: 'neutral',
      headline:
        pb >= 0.5 ? 'Dentro de su rango habitual, en la mitad alta' : 'Dentro de su rango habitual, en la mitad baja',
      why: 'El precio se mueve dentro de lo normal para las últimas 20 velas.',
      caveat: 'Dentro del rango, las bandas dicen poco por sí solas.',
    },
  };
}

/**
 * Volumen relativo. Con `durationOf` (bolsa: la última vela de la sesión es más corta, p. ej. la de 1 h
 * de las 15:30 dura 30 min), se compara el volumen POR SEGUNDO para no confundir "vela corta" con
 * "poca actividad".
 */
function readVolume(
  candles: readonly Candle[],
  k: number,
  timeframe: Timeframe,
  durationOf?: (time: number) => number,
): Reading {
  // `durationOf` debe devolver segundos > 0; si no, se compara el volumen tal cual (sin normalizar).
  const norm = !!durationOf && candles.slice(k - T.volLookback, k + 1).every((cd) => durationOf(cd.time) > 0);
  const rate = (i: number) => (norm ? candles[i].volume / durationOf!(candles[i].time) : candles[i].volume);
  const v = rate(k);
  let sum = 0;
  for (let i = k - T.volLookback; i < k; i++) sum += rate(i);
  const avg = sum / T.volLookback;
  const rvol = v / avg;
  const high = NOISY.has(timeframe) ? T.rvolHighNoisy : T.rvolHigh;
  const c = candles[k];
  const dir: Lean = c.close > c.open ? 'up' : c.close < c.open ? 'down' : 'neutral';
  const zone = {
    at: rvol >= high ? ('high' as const) : rvol <= T.rvolLow ? ('low' as const) : ('mid' as const),
    num: rvol,
    cuts: [T.rvolLow, high] as [number, number],
  };
  const base = {
    id: 'volume' as const,
    indicator: INDICATOR.volume,
    glossary: 'volumen' as const,
    value: `×${nf1.format(rvol)}`,
    zone,
  };
  const caveat = 'Mucho volumen indica actividad, no acierto: el movimiento puede darse la vuelta igualmente.';
  if (rvol >= high)
    return {
      ...base,
      lean: dir,
      headline:
        dir === 'up'
          ? 'La última vela subió con mucha más actividad de lo normal'
          : dir === 'down'
            ? 'La última vela bajó con mucha más actividad de lo normal'
            : 'La última vela tuvo mucha más actividad de lo normal',
      why: `Se negoció ${nf1.format(rvol)} veces lo habitual de ${velas(T.volLookback)}. Un movimiento con mucha actividad se suele considerar más «serio».`,
      caveat,
    };
  if (rvol <= T.rvolLow)
    return {
      ...base,
      lean: 'neutral',
      headline: 'Poca actividad en la última vela',
      why: `Se negoció menos de lo habitual de ${velas(T.volLookback)}: el movimiento tiene poco respaldo.`,
      caveat,
    };
  return {
    ...base,
    lean: 'neutral',
    headline: 'Actividad normal en la última vela',
    why: `Se negoció más o menos lo habitual de ${velas(T.volLookback)}.`,
    caveat,
  };
}

/** 1 si a > b, -1 si a < b, 0 si empatan. */
const cmp = (a: number, b: number): number => (a > b ? 1 : a < b ? -1 : 0);

/**
 * Resumen por familias, para no contar varias veces lo mismo (precio sobre la media, MACD positivo
 * y tendencia miden casi lo mismo: la inercia).
 * - Inercia: mayoría de {precio vs EMA 20, precio vs SMA 50, MACD vs 0, barras del MACD}: cuenta con 3 de 4.
 * - Extremo (RSI y bandas): cuenta si uno apunta y el otro no lo contradice; NO cuenta con tendencia.
 * - Volumen: no vota; solo se menciona si acompaña a la inercia.
 * - Con el precio de lado, cualquier inclinación es solo "ligera".
 * Mercado muy tranquilo (squeeze) → sin señal clara.
 */
export function summarize(args: {
  inertia: number[];
  rsiVote: number;
  bandsVote: number;
  trend: Trend | null;
  squeeze: boolean;
  volumeLean: Lean | null;
}): SignalReport['summary'] {
  const ups = args.inertia.filter((v) => v > 0).length;
  const downs = args.inertia.filter((v) => v < 0).length;
  const I = ups >= 3 ? 1 : downs >= 3 ? -1 : 0;
  let E = 0;
  if (args.trend === 'flat' || args.trend === null) {
    const { rsiVote: a, bandsVote: b } = args;
    if (a !== 0 && b !== -a) E = a;
    else if (b !== 0 && a !== -b) E = b;
  }
  const disclaimer = 'No es una predicción: es cómo se suelen interpretar los indicadores ahora mismo.';
  if (args.squeeze)
    return {
      lean: 'none',
      slight: false,
      title: 'Sin señal clara: el mercado está muy tranquilo',
      detail: 'Esa calma suele acabar en un movimiento fuerte, pero los indicadores no dicen hacia dónde.',
    };
  if (I !== 0 && E === -I)
    return {
      lean: 'mixed',
      slight: false,
      title: 'Las lecturas se contradicen',
      detail:
        'La dirección reciente va hacia un lado, pero el movimiento parece exagerado hacia ese mismo lado. No hay una lectura clara.',
    };
  const dir = I !== 0 ? I : E;
  if (dir === 0)
    return {
      lean: 'none',
      slight: false,
      title: 'Sin señal clara',
      detail: 'Los indicadores no apuntan con claridad en ninguna dirección.',
    };
  // Sin tendencia a favor (de lado, desconocida o en contra), la inercia da muchas falsas alarmas: solo "ligeramente".
  const slight = I === 0 || args.trend !== (dir > 0 ? 'up' : 'down');
  const word = dir > 0 ? 'la subida' : 'la bajada';
  const vol =
    !slight && args.volumeLean === (dir > 0 ? 'up' : 'down')
      ? ' La última vela, además, vino con mucha actividad.'
      : '';
  return {
    lean: dir > 0 ? 'up' : 'down',
    slight,
    title: `Las lecturas se inclinan ${slight ? 'ligeramente ' : ''}hacia ${word}`,
    detail: `${disclaimer}${vol}`,
  };
}

/**
 * Lee las velas CERRADAS (la última es la que se lee). Devuelve null si no hay ninguna.
 * `hasVolume`: false en divisas; además se exige volumen > 0 en las 21 últimas.
 */
export function readSignals(
  closed: readonly Candle[],
  ctx: { hasVolume: boolean; timeframe: Timeframe; durationOf?: (time: number) => number; minMove?: number },
): SignalReport | null {
  const candles = closed.length > T.maxBars ? closed.slice(-T.maxBars) : closed;
  const n = candles.length;
  if (!n) return null;
  const k = n - 1;
  const c = candles.map((x) => x.close);
  const x: Calc = {
    c,
    k,
    atr: [],
    ema: [],
    sma: [],
    bb: { mid: [], upper: [], lower: [] },
    rsi: [],
    macd: new MacdCalc(12, 26, 9),
  };
  fillAtr(candles, x.atr, 14);
  fillEma(c, x.ema, 20);
  fillSma(c, x.sma, 50);
  fillBollinger(c, x.bb, 20, 2);
  const rsi = new RsiCalc(14);
  rsi.fill(c);
  x.rsi = rsi.out;
  x.macd.fill(c);

  const readings: Reading[] = [];
  const unavailable: SignalReport['unavailable'] = [];
  const has = (id: ReadingId) => n >= MIN_BARS[id];
  const skip = (id: ReadingId, reason: 'bars' | 'novolume' = 'bars') =>
    unavailable.push({ id, indicator: INDICATOR[id], reason });

  const trend = has('trend') ? trendOf(x) : null;
  if (trend) readings.push(readTrend(trend));
  else skip('trend');

  if (has('average') && x.ema[k] !== undefined && x.sma[k] !== undefined && x.atr[k] !== undefined)
    readings.push(readAverage(x));
  else skip('average');

  if (has('momentum') && x.macd.hist[k] !== undefined) readings.push(readMomentum(x, ctx.timeframe));
  else skip('momentum');

  let rsiVote = 0;
  if (has('rsi') && x.rsi[k] !== undefined) {
    const r = readRsi(x, trend);
    readings.push(r);
    const v = x.rsi[k]!;
    rsiVote = v <= T.rsiLow ? 1 : v >= T.rsiHigh ? -1 : 0;
  } else skip('rsi');

  let bandsVote = 0;
  let squeeze = false;
  if (has('bands') && x.bb.mid[k] !== undefined) {
    const b = readBands(x, trend);
    readings.push(b.reading);
    squeeze = b.squeeze;
    bandsVote = b.pb === null ? 0 : b.pb < 0 ? 1 : b.pb > 1 ? -1 : 0;
  } else skip('bands');

  let volumeLean: Lean | null = null;
  const volOk =
    ctx.hasVolume && n >= MIN_BARS.volume && candles.slice(k - T.volLookback, k + 1).every((cd) => cd.volume > 0);
  if (volOk) {
    const r = readVolume(candles, k, ctx.timeframe, ctx.durationOf);
    readings.push(r);
    volumeLean = r.lean;
  } else if (ctx.hasVolume) skip('volume', n >= MIN_BARS.volume ? 'novolume' : 'bars');

  // Inercia: solo con todos sus componentes.
  const inertiaOk =
    n >= MIN_BARS.trend &&
    x.ema[k] !== undefined &&
    x.sma[k] !== undefined &&
    x.macd.hist[k] !== undefined &&
    x.atr[k] !== undefined;
  const summary = inertiaOk
    ? summarize({
        inertia: [
          Math.abs(c[k] - x.ema[k]!) <= Math.max(T.emaBandAtr * x.atr[k]!, flatEps(c[k])) ? 0 : cmp(c[k], x.ema[k]!),
          sgn(c[k] - x.sma[k]!, c[k]),
          sgn(x.macd.macd[k]!, c[k]),
          sgn(x.macd.hist[k]!, c[k]),
        ],
        rsiVote,
        bandsVote,
        trend,
        squeeze,
        volumeLean,
      })
    : {
        lean: 'none' as const,
        slight: false,
        title: 'Aún no hay suficientes velas',
        detail: `Hacen falta al menos ${MIN_BARS.trend} velas cerradas para leer la dirección (hay ${n}).`,
      };

  const notes: string[] = [];
  if (NOISY.has(ctx.timeframe))
    notes.push(
      `En velas de ${ctx.timeframe === '1m' ? '1 minuto' : '5 minutos'} hay mucho ruido: estas lecturas fallan todavía más.`,
    );
  if (n < T.fewBars) notes.push(`Hay poca historia (${n} velas): las lecturas son menos fiables.`);

  const shapeOpts = {
    minMove: ctx.minMove,
    durationOf: ctx.durationOf,
    intervalSec: timeframeSeconds(ctx.timeframe),
  };
  const shapes = findShapes(candles, shapeOpts);
  return {
    asOf: candles[k].time,
    last: candles[k],
    timeframe: ctx.timeframe,
    bars: n,
    summary,
    readings,
    unavailable,
    notes,
    move: moveContext(candles),
    shapes,
    lastBody: bodySize(candles, n - 1, shapeOpts),
    // Las de `shapes` y las anteriores (para dibujar la caída o subida de antes) y la media de tamaños.
    recent: candles.slice(-(SHAPE.recent + SHAPE.lookback + SHAPE.trendBars + 2)),
  };
}

/** Clave para no recalcular si la última vela cerrada no ha cambiado. */
export function signalsKey(closed: readonly Candle[]): string {
  const l = closed[closed.length - 1];
  return l ? `${closed.length}:${l.time}:${l.open}:${l.high}:${l.low}:${l.close}:${l.volume}` : '';
}
