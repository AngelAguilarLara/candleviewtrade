import { formatClock, formatWhen } from './format/date';

/**
 * Próximos anuncios de tipos de interés de la Fed y del BCE (requisito "Público": contexto, nunca previsión).
 * Datos ESTÁTICOS copiados de las webs oficiales. Cuando se acaben, la sección se oculta sola; en desarrollo
 * se avisa por consola con 60 días de margen. Renovar a mano (ver docs/TRASPASO.md).
 */

export type BankId = 'fed' | 'ecb';

export interface Bank {
  id: BankId;
  name: string;
  /** Dónde se comprobaron las fechas. */
  source: string;
  /** Zona horaria y hora (minutos desde medianoche) habitual del anuncio. */
  tz: string;
  minutes: number;
  /** Fechas (AAAA-MM-DD) del día del ANUNCIO (segundo día de la reunión). */
  dates: readonly string[];
}

/** Cuándo se comprobaron las fechas en las webs oficiales. */
export const VERIFIED_AT = '2026-12-06';

export const BANKS: readonly Bank[] = [
  {
    id: 'fed',
    name: 'Reserva Federal (EE. UU.)',
    source: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm',
    // Comunicado a las 14:00 de Nueva York (convención habitual; la web no da la hora en el calendario).
    tz: 'America/New_York',
    minutes: 14 * 60,
    // La Fed avisa: cada fecha es provisional hasta la reunión anterior.
    dates: ['2026-12-09', '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-11-17'],
  },
  {
    id: 'ecb',
    name: 'Banco Central Europeo',
    source: 'https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html',
    // Decisión a las 14:15 de Fráncfort (convención habitual; el calendario no da la hora).
    tz: 'Europe/Berlin',
    minutes: 14 * 60 + 15,
    dates: [
      '2026-12-17',
      '2027-02-04',
      '2027-03-18',
      '2027-04-29',
      '2027-06-10',
      '2027-07-22',
      '2027-09-09',
      '2027-10-28',
      '2027-12-16',
      '2028-02-03',
      '2028-03-23',
      '2028-05-04',
      '2028-06-08',
      '2028-07-20',
      '2028-09-07',
      '2028-10-12',
      '2028-12-07',
    ],
  },
];

/** Desfase (ms) de una zona horaria en un instante: hora local − UTC. */
function tzOffset(tz: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - utcMs;
}

/** "2026-12-09" a las `minutes` en la zona `tz` → ms UTC (corrige el cambio de hora). */
export function zonedTime(date: string, minutes: number, tz: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const first = guess - tzOffset(tz, guess);
  return guess - tzOffset(tz, first);
}

export interface BankEvent {
  bank: Bank;
  /** Hora del anuncio (ms). */
  at: number;
}

/** Tras el anuncio se sigue enseñando un rato ("hoy a las 20:00") antes de pasar al siguiente. */
export const SHOW_AFTER_MS = 3 * 3600_000;

/** El próximo anuncio de cada banco (los que ya no tienen fechas no salen), del más cercano al más lejano. */
export function upcomingEvents(now = Date.now(), banks: readonly Bank[] = BANKS): BankEvent[] {
  const out: BankEvent[] = [];
  for (const bank of banks) {
    for (const date of bank.dates) {
      const at = zonedTime(date, bank.minutes, bank.tz);
      if (at + SHOW_AFTER_MS > now) {
        out.push({ bank, at });
        break;
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Bancos a los que les quedan menos de `days` días de fechas: hay que renovar la lista. */
export function banksRunningOut(now = Date.now(), days = 60, banks: readonly Bank[] = BANKS): BankId[] {
  return banks
    .filter((b) => {
      const last = b.dates[b.dates.length - 1];
      return !last || zonedTime(last, b.minutes, b.tz) - now < days * 86400_000;
    })
    .map((b) => b.id);
}

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * Cuándo es, en la hora del usuario y como aproximada (la hora es la habitual, no la confirmada):
 * "mañana hacia las 20:00", "el mié hacia las 20:00", "jue 17 dic, hacia las 14:15";
 * pasada la hora: "hoy, anunciado hacia las 20:00" (o "ayer, …" si ya cambió el día del usuario).
 */
export function formatEventWhen(at: number, now = Date.now()): string {
  if (at <= now) {
    // Se sigue enseñando unas horas: puede haber pasado la medianoche del usuario (anuncio de "ayer").
    const sameDay = new Date(at).toDateString() === new Date(now).toDateString();
    return `${sameDay ? 'hoy' : 'ayer'}, anunciado hacia las ${formatClock(at)}`;
  }
  if (at - now < 6 * 86400_000) return formatWhen(at, now).replace(' a las ', ' hacia las ');
  return `${dayFmt.format(new Date(at)).replace(/[.,]/g, '')}, hacia las ${formatClock(at)}`;
}
