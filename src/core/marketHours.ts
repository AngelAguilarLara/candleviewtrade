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

/** Festivos de NYSE (fuente: calendario oficial de NYSE). Revisar antes de 2028. */
export const US_HOLIDAYS = new Set([
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07',
  '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06',
  '2027-11-25', '2027-12-24',
]);
/** Días con cierre a las 13:00. */
export const US_EARLY_CLOSES = new Set(['2026-11-27', '2026-12-24', '2027-11-26']);
/** Último año con festivos cargados (después solo se aplica la regla de lunes a viernes). */
export const US_HOLIDAYS_UNTIL = 2027;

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

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function isUsTradingDay(y: number, m: number, d: number): boolean {
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd >= 1 && wd <= 5 && !US_HOLIDAYS.has(iso(y, m, d));
}

const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;
const EARLY_CLOSE_MIN = 13 * 60;

/** Sesión de un día de bolsa (ms UTC), o null si ese día no abre. */
export function usSession(y: number, m: number, d: number): { open: number; close: number } | null {
  if (!isUsTradingDay(y, m, d)) return null;
  const close = US_EARLY_CLOSES.has(iso(y, m, d)) ? EARLY_CLOSE_MIN : CLOSE_MIN;
  return { open: nyTime(y, m, d, OPEN_MIN), close: nyTime(y, m, d, close) };
}

export interface MarketStatus {
  open: boolean;
  /** Próxima apertura (si está cerrado) o próximo cierre (si está abierto), en ms. null = siempre abierto. */
  next: number | null;
  /** Hoy es festivo (solo bolsa). */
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

function fxStatus(now: number): MarketStatus {
  const p = nyParts(now);
  const FIVE_PM = 17 * 60;
  // Cerrado: viernes desde las 17:00, todo el sábado y el domingo hasta las 17:00.
  const closed = (p.weekday === 5 && p.minutes >= FIVE_PM) || p.weekday === 6 || (p.weekday === 0 && p.minutes < FIVE_PM);
  if (closed) {
    const toSunday = (7 - p.weekday) % 7; // viernes → 2, sábado → 1, domingo → 0
    const s = addDays(p.y, p.m, p.d, toSunday);
    return { open: false, next: nyTime(s.y, s.m, s.d, FIVE_PM) };
  }
  const toFriday = (5 - p.weekday + 7) % 7;
  const f = addDays(p.y, p.m, p.d, toFriday);
  return { open: true, next: nyTime(f.y, f.m, f.d, FIVE_PM) };
}

/** Último cierre del mercado antes de `now` (ms). Cripto: no cierra (null). */
export function lastClose(kind: MarketKind, now = Date.now()): number | null {
  if (kind === 'crypto') return null;
  const p = nyParts(now);
  if (kind === 'fx') {
    const back = (p.weekday - 5 + 7) % 7; // días desde el último viernes
    const f = addDays(p.y, p.m, p.d, -back);
    const t = nyTime(f.y, f.m, f.d, 17 * 60);
    return t <= now ? t : (() => {
      const g = addDays(f.y, f.m, f.d, -7);
      return nyTime(g.y, g.m, g.d, 17 * 60);
    })();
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
