import type { MarketKind } from './market';

/**
 * Horario de los mercados (puro, sin red ni consultas):
 * - Bolsa de EE. UU. (NYSE/Nasdaq): lunes a viernes 9:30–16:00 hora de Nueva York, salvo festivos;
 *   algunos días cierra a las 13:00.
 * - Divisas: de domingo 17:00 a viernes 17:00 hora de Nueva York.
 * - Cripto: siempre abierto.
 * La zona America/New_York se resuelve con Intl, así que los cambios de hora salen solos.
 */

const NY = 'America/New_York';

/**
 * Festivos y cierres a las 13:00 de NYSE CALCULADOS con sus reglas (no hay lista que caduque).
 * Comprobado contra el calendario oficial de 2026 y 2027 en los tests.
 *  - Fijos: Año Nuevo, Juneteenth (19-jun), Independencia (4-jul), Navidad. En sábado se cierra el viernes
 *    anterior (salvo Año Nuevo: NYSE no cierra el 31-dic); en domingo, el lunes siguiente.
 *  - Lunes: Martin Luther King (3.er lunes de enero), Presidentes (3.º de febrero), Memorial Day (último de
 *    mayo), Labor Day (1.er lunes de septiembre). Acción de Gracias: 4.º jueves de noviembre.
 *  - Viernes Santo (dos días antes del Domingo de Pascua).
 *  - 13:00: el 3-jul y el 24-dic si caen de lunes a jueves, y el día después de Acción de Gracias.
 * Cierres extraordinarios (lutos nacionales…) no se pueden prever: se añadirían a `US_EXTRA_CLOSED`.
 */
export const US_EXTRA_CLOSED = new Set<string>();

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const weekdayOf = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

/** n-ésimo día de la semana `wd` del mes (n = -1: el último). */
function nthWeekday(y: number, m: number, wd: number, n: number): number {
  if (n > 0) {
    const first = weekdayOf(y, m, 1);
    return 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
  }
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return last - ((weekdayOf(y, m, last) - wd + 7) % 7);
}

/** Domingo de Pascua (calendario gregoriano, algoritmo anónimo): [mes, día]. */
export function easter(y: number): [number, number] {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

const holidayCache = new Map<number, { closed: Set<string>; early: Set<string> }>();

/** Festivos y cierres a las 13:00 de un año (AAAA-MM-DD). */
export function usHolidays(y: number): { closed: Set<string>; early: Set<string> } {
  const hit = holidayCache.get(y);
  if (hit) return hit;
  const closed = new Set<string>();
  const early = new Set<string>();
  const add = (yy: number, m: number, d: number) => {
    const t = new Date(Date.UTC(yy, m - 1, d));
    // Solo cuenta si cae en el año pedido (Navidad en sábado → viernes 24, mismo año).
    if (t.getUTCFullYear() === y) closed.add(iso(y, t.getUTCMonth() + 1, t.getUTCDate()));
  };
  const fixed = (m: number, d: number, allowFriday = true) => {
    const wd = weekdayOf(y, m, d);
    if (wd === 6) {
      if (allowFriday) add(y, m, d - 1);
    } else if (wd === 0) add(y, m, d + 1);
    else add(y, m, d);
  };
  fixed(1, 1, false);
  fixed(6, 19);
  fixed(7, 4);
  fixed(12, 25);
  add(y, 1, nthWeekday(y, 1, 1, 3));
  add(y, 2, nthWeekday(y, 2, 1, 3));
  add(y, 5, nthWeekday(y, 5, 1, -1));
  add(y, 9, nthWeekday(y, 9, 1, 1));
  const thanks = nthWeekday(y, 11, 4, 4);
  add(y, 11, thanks);
  const [em, ed] = easter(y);
  add(y, em, ed - 2);
  for (const d of US_EXTRA_CLOSED) if (d.startsWith(`${y}-`)) closed.add(d);

  const earlyIf = (m: number, d: number) => {
    const wd = weekdayOf(y, m, d);
    if (wd >= 1 && wd <= 4 && !closed.has(iso(y, m, d))) early.add(iso(y, m, d));
  };
  earlyIf(7, 3);
  earlyIf(12, 24);
  early.add(iso(y, 11, thanks + 1));
  const out = { closed, early };
  holidayCache.set(y, out);
  return out;
}

const dtf = new Intl.DateTimeFormat('en-US', {
  timeZone: NY,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  weekday: 'short',
});
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface NyParts {
  y: number;
  m: number; // 1-12
  d: number;
  weekday: number; // 0 = domingo
  minutes: number; // minutos desde medianoche (hora de NY)
  date: string; // YYYY-MM-DD
}

export function nyParts(ms: number): NyParts {
  const p: Record<string, string> = {};
  for (const x of dtf.formatToParts(new Date(ms))) p[x.type] = x.value;
  const y = +p.year;
  const m = +p.month;
  const d = +p.day;
  return {
    y,
    m,
    d,
    weekday: WEEKDAYS.indexOf(p.weekday),
    minutes: +p.hour * 60 + +p.minute,
    date: `${p.year}-${p.month}-${p.day}`,
  };
}

/** Instante (ms UTC) de una hora de pared de Nueva York. */
export function nyTime(y: number, m: number, d: number, minutes: number): number {
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const p = nyParts(guess);
  const wall = Date.UTC(p.y, p.m - 1, p.d, Math.floor(p.minutes / 60), p.minutes % 60);
  return guess - (wall - guess);
}

function addDays(y: number, m: number, d: number, n: number) {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), weekday: t.getUTCDay() };
}

export function isUsTradingDay(y: number, m: number, d: number): boolean {
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd >= 1 && wd <= 5 && !usHolidays(y).closed.has(iso(y, m, d));
}

const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;
const EARLY_CLOSE_MIN = 13 * 60;

/** Sesión de un día de bolsa (ms UTC), o null si ese día no abre. */
export function usSession(y: number, m: number, d: number): { open: number; close: number } | null {
  if (!isUsTradingDay(y, m, d)) return null;
  const close = usHolidays(y).early.has(iso(y, m, d)) ? EARLY_CLOSE_MIN : CLOSE_MIN;
  return { open: nyTime(y, m, d, OPEN_MIN), close: nyTime(y, m, d, close) };
}

export interface MarketStatus {
  open: boolean;
  /** Próxima apertura (si está cerrado) o próximo cierre (si está abierto), en ms. null = siempre abierto. */
  next: number | null;
  /** Hoy es festivo (bolsa; en divisas, 25-dic y 1-ene). */
  holiday?: boolean;
}

function usStatus(now: number): MarketStatus {
  const p = nyParts(now);
  const today = usSession(p.y, p.m, p.d);
  if (today && now >= today.open && now < today.close) return { open: true, next: today.close };
  if (today && now < today.open) return { open: false, next: today.open };
  for (let i = 1; i <= 10; i++) {
    const n = addDays(p.y, p.m, p.d, i);
    const s = usSession(n.y, n.m, n.d);
    if (s) return { open: false, next: s.open, holiday: p.weekday >= 1 && p.weekday <= 5 && !today };
  }
  return { open: false, next: null };
}

/**
 * Divisas: el "día de mercado" empieza a las 17:00 de Nueva York del día anterior (el lunes abre el domingo
 * a las 17:00). Cerrados: los días de mercado de sábado y domingo, y el 25 de diciembre y el 1 de enero
 * (no hay mercado interbancario). Es una regla, sin listas que caduquen.
 */
const FX_ROLL_MIN = 17 * 60;

/** Día de mercado de divisas al que pertenece un instante. */
function fxDay(ms: number) {
  const p = nyParts(ms);
  return p.minutes >= FX_ROLL_MIN ? addDays(p.y, p.m, p.d, 1) : { y: p.y, m: p.m, d: p.d, weekday: p.weekday };
}

function fxHoliday(m: number, d: number) {
  return (m === 12 && d === 25) || (m === 1 && d === 1);
}

function fxClosedDay(y: number, m: number, d: number): boolean {
  const wd = weekdayOf(y, m, d);
  return wd === 0 || wd === 6 || fxHoliday(m, d);
}

/** Instante en que empieza un día de mercado de divisas: las 17:00 NY del día anterior. */
function fxDayStart(y: number, m: number, d: number): number {
  const prev = addDays(y, m, d, -1);
  return nyTime(prev.y, prev.m, prev.d, FX_ROLL_MIN);
}

function fxStatus(now: number): MarketStatus {
  const t = fxDay(now);
  const closed = fxClosedDay(t.y, t.m, t.d);
  for (let i = 1; i <= 14; i++) {
    const n = addDays(t.y, t.m, t.d, i);
    if (fxClosedDay(n.y, n.m, n.d) !== closed) {
      const next = fxDayStart(n.y, n.m, n.d);
      return closed ? { open: false, next, ...(fxHoliday(t.m, t.d) ? { holiday: true } : {}) } : { open: true, next };
    }
  }
  return { open: !closed, next: null };
}

/** ¿Está abierto el mercado de divisas en algún momento de [startMs, endMs)? */
export function fxOpenWithin(startMs: number, endMs: number): boolean {
  // Atajo: de martes a jueves (UTC) siempre abre, salvo cerca de Navidad y Año Nuevo.
  const t = new Date(startMs);
  const wd = t.getUTCDay();
  const m = t.getUTCMonth() + 1;
  const d = t.getUTCDate();
  const nearHoliday = (m === 12 && d >= 24) || (m === 1 && d <= 2);
  if (wd >= 2 && wd <= 4 && !nearHoliday && endMs - startMs <= 86_400_000) return true;
  const s = fxStatus(startMs);
  return s.open || (s.next !== null && s.next < endMs);
}

/**
 * Twelve Data da velas de divisas también con el mercado cerrado (fin de semana, 25-dic, 1-ene), con
 * precios que se mueven. Se quitan para que el gráfico no enseñe actividad cuando la app dice "cerrado":
 *  - de menos de un día: las que no tienen ningún momento con el mercado abierto;
 *  - diarias: las de un día de mercado cerrado (sábado, domingo y esos festivos; fecha UTC de la vela);
 *  - semanales o más: se quedan (dentro de cada vela no se puede separar el fin de semana).
 */
export function fxTradingCandles<T extends { time: number }>(candles: T[], intervalSec: number): T[] {
  if (intervalSec >= 7 * 86_400) return candles;
  if (intervalSec >= 86_400) return candles.filter((c) => !fxClosedUtcDate(c.time * 1000));
  // Las aperturas y cierres caen en horas en punto (UTC): una vela de 1 h o menos, alineada, está abierta
  // o cerrada igual que su hora. Se recuerda por hora (miles de velas de 1 m sin repetir la cuenta).
  const byHour = new Map<number, boolean>();
  const aligned = intervalSec <= 3600 && 3600 % intervalSec === 0;
  return candles.filter((c) => {
    if (!aligned || c.time % intervalSec !== 0) return fxOpenWithin(c.time * 1000, (c.time + intervalSec) * 1000);
    const h = Math.floor(c.time / 3600);
    let open = byHour.get(h);
    if (open === undefined) {
      open = fxOpenWithin(h * 3_600_000, (h + 1) * 3_600_000);
      byHour.set(h, open);
    }
    return open;
  });
}

/** ¿La fecha UTC de este instante es un día de mercado de divisas cerrado (sábado, domingo, 25-dic, 1-ene)? */
export function fxClosedUtcDate(ms: number): boolean {
  const t = new Date(ms);
  return fxClosedDay(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/**
 * Si justo antes de `ms` el mercado de divisas está cerrado, el último cierre (ms); si no, null.
 * Sirve para no pedir a Twelve Data un tramo que cae entero en fin de semana (en 1 m, 1000 velas
 * son menos que un fin de semana: llegarían todas cerradas y, quitadas, nada).
 */
export function fxClosedEnd(ms: number): number | null {
  if (fxStatus(ms - 1000).open) return null;
  return lastClose('fx', ms - 1000);
}

/** Último cierre del mercado antes de `now` (ms). Cripto: no cierra (null). */
export function lastClose(kind: MarketKind, now = Date.now()): number | null {
  if (kind === 'crypto') return null;
  const p = nyParts(now);
  if (kind === 'fx') {
    // El último paso de "abierto" a "cerrado" que ya haya ocurrido.
    const t = fxDay(now);
    for (let i = 0; i <= 14; i++) {
      const n = addDays(t.y, t.m, t.d, -i);
      const prev = addDays(n.y, n.m, n.d, -1);
      if (fxClosedDay(n.y, n.m, n.d) && !fxClosedDay(prev.y, prev.m, prev.d)) {
        const at = fxDayStart(n.y, n.m, n.d);
        if (at <= now) return at;
      }
    }
    return null;
  }
  for (let i = 0; i <= 10; i++) {
    const n = addDays(p.y, p.m, p.d, -i);
    const s = usSession(n.y, n.m, n.d);
    if (s && s.close <= now) return s.close;
  }
  return null;
}

export function marketStatus(kind: MarketKind, now = Date.now()): MarketStatus {
  if (kind === 'crypto') return { open: true, next: null };
  return kind === 'us' ? usStatus(now) : fxStatus(now);
}

/**
 * Cierre (s UTC) de la vela en curso de bolsa, anclada a la apertura (9:30 + k·intervalo, como Twelve Data)
 * y recortada al cierre de la sesión. null si la bolsa está cerrada.
 */
export function usCandleCloseAt(nowSec: number, intervalSec: number): number | null {
  const p = nyParts(nowSec * 1000);
  const s = usSession(p.y, p.m, p.d);
  if (!s || nowSec * 1000 < s.open || nowSec * 1000 >= s.close) return null;
  const open = s.open / 1000;
  const close = s.close / 1000;
  if (intervalSec >= 86400) return close; // diaria (y semanal: se muestra el cierre de hoy)
  const start = open + Math.floor((nowSec - open) / intervalSec) * intervalSec;
  return Math.min(start + intervalSec, close);
}
