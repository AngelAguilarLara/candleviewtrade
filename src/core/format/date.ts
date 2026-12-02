import { deviceTimeZone } from '../time';

const LOCALE = 'es-ES';

type Kind = 'year' | 'month' | 'day' | 'time' | 'seconds' | 'full' | 'date';

const OPTS: Record<Kind, Intl.DateTimeFormatOptions> = {
  year: { year: 'numeric' },
  month: { month: 'short' },
  day: { day: 'numeric', month: 'short' },
  time: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  seconds: { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' },
  full: { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  date: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
};

const cache = new Map<string, Intl.DateTimeFormat>();
function dtf(kind: Kind, utc: boolean): Intl.DateTimeFormat {
  const key = `${kind}|${utc}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(LOCALE, { ...OPTS[kind], timeZone: utc ? 'UTC' : deviceTimeZone });
    cache.set(key, f);
  }
  return f;
}

/**
 * Fecha/hora de una vela a partir de su tiempo real (UTC).
 * Velas diarias+ en UTC (así no se desplaza el día); intradía en hora local.
 */
export function formatCandleTime(seconds: number, dailyOrMore: boolean): string {
  const d = new Date(seconds * 1000);
  return dailyOrMore ? dtf('date', true).format(d) : dtf('full', false).format(d);
}

/**
 * Para el gráfico: los tiempos ya vienen desplazados a hora local (ver core/time.ts),
 * así que siempre se formatean como UTC.
 */
export function formatChartTime(chartSeconds: number, dailyOrMore: boolean): string {
  return dtf(dailyOrMore ? 'date' : 'full', true).format(new Date(chartSeconds * 1000));
}

/** Marcas del eje temporal (tipos = TickMarkType de lightweight-charts). Tiempos de gráfico → UTC. */
export function formatTickMark(chartSeconds: number, tickMarkType: number): string {
  const d = new Date(chartSeconds * 1000);
  switch (tickMarkType) {
    case 0:
      return dtf('year', true).format(d);
    case 1:
      return dtf('month', true).format(d);
    case 2:
      return dtf('day', true).format(d);
    case 4:
      return dtf('seconds', true).format(d);
    default:
      return dtf('time', true).format(d);
  }
}

/** "18:42" en hora local, para "datos de HH:MM". */
export function formatClock(ms: number): string {
  return dtf('time', false).format(new Date(ms));
}

const weekdayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });

/**
 * Momento futuro cercano en hora local: "hoy a las 15:30", "mañana a las 15:30", "el lun a las 15:30".
 * (Para "Bolsa cerrada · abre …".)
 */
export function formatWhen(ms: number, now = Date.now()): string {
  const d = new Date(ms);
  const n = new Date(now);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(n)) / 86400_000);
  const at = `a las ${formatClock(ms)}`;
  if (diff === 0) return `hoy ${at}`;
  if (diff === 1) return `mañana ${at}`;
  if (diff > 1 && diff < 7) return `el ${weekdayFmt.format(d).replace('.', '')} ${at}`;
  return formatDataTime(ms, now);
}

/**
 * Hora de unos datos guardados: "18:42" si son de hoy, "ayer 18:42", o "28 nov 18:42".
 * (Unos datos de hace días con solo la hora parecerían de hoy.)
 */
export function formatDataTime(ms: number, now = Date.now()): string {
  const d = new Date(ms);
  const same = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const today = new Date(now);
  if (same(d, today)) return formatClock(ms);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (same(d, yesterday)) return `ayer ${formatClock(ms)}`;
  const day = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(d).replace('.', '');
  return `${day} ${formatClock(ms)}`;
}
