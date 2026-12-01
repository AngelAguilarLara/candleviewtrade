/**
 * lightweight-charts trabaja en UTC y coloca las marcas de día/mes según UTC.
 * Para que el eje muestre la hora local (marcas de día a medianoche local) se
 * desplazan los tiempos intradía por el desfase de la zona y luego se formatean como UTC.
 */
export const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(timeZone: string) {
  let f = fmtCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    fmtCache.set(timeZone, f);
  }
  return f;
}

const offsetCache = new Map<string, number>();

/** Desfase (segundos) de la zona respecto a UTC en ese instante. Madrid en invierno → 3600. */
export function tzOffsetSeconds(utcSeconds: number, timeZone: string = deviceTimeZone): number {
  // El desfase solo cambia en horas en punto: cacheamos por hora.
  const hourKey = `${timeZone}|${Math.floor(utcSeconds / 3600)}`;
  const cached = offsetCache.get(hourKey);
  if (cached !== undefined) return cached;
  const p = Object.fromEntries(
    partsFormatter(timeZone)
      .formatToParts(new Date(utcSeconds * 1000))
      .map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) / 1000;
  const offset = Math.round((asUtc - Math.floor(utcSeconds)) / 60) * 60;
  if (offsetCache.size > 5000) offsetCache.clear();
  offsetCache.set(hourKey, offset);
  return offset;
}

/** Tiempo real (UTC) → tiempo del gráfico (hora local "como si fuera UTC"). */
export function toChartTime(utcSeconds: number, timeZone: string = deviceTimeZone): number {
  return utcSeconds + tzOffsetSeconds(utcSeconds, timeZone);
}

/** Inversa de toChartTime. */
export function fromChartTime(chartSeconds: number, timeZone: string = deviceTimeZone): number {
  const guess = chartSeconds - tzOffsetSeconds(chartSeconds, timeZone);
  return chartSeconds - tzOffsetSeconds(guess, timeZone);
}
