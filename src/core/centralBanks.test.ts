import { describe, expect, it } from 'vitest';
import { BANKS, SHOW_AFTER_MS, banksRunningOut, formatEventWhen, upcomingEvents, zonedTime, type Bank } from './centralBanks';

const utc = (s: string) => Date.parse(s);

describe('zonedTime (hora de un lugar → UTC, con cambio de hora)', () => {
  it('Nueva York en invierno y en verano', () => {
    expect(zonedTime('2026-12-09', 14 * 60, 'America/New_York')).toBe(utc('2026-12-09T19:00:00Z'));
    expect(zonedTime('2027-06-09', 14 * 60, 'America/New_York')).toBe(utc('2027-06-09T18:00:00Z'));
  });
  it('Fráncfort en invierno y en verano', () => {
    expect(zonedTime('2026-12-17', 14 * 60 + 15, 'Europe/Berlin')).toBe(utc('2026-12-17T13:15:00Z'));
    expect(zonedTime('2027-07-22', 14 * 60 + 15, 'Europe/Berlin')).toBe(utc('2027-07-22T12:15:00Z'));
  });
});

describe('datos de los bancos centrales', () => {
  // Comprueba los datos copiados, no la fecha de hoy: este test no caduca.
  it('fechas válidas, ordenadas y en el día de la semana del anuncio (Fed miércoles, BCE jueves)', () => {
    const weekday = { fed: 3, ecb: 4 } as const;
    for (const b of BANKS) {
      const days = b.dates.map((d) => new Date(`${d}T12:00:00Z`));
      for (const d of days) expect(d.getUTCDay()).toBe(weekday[b.id]);
      expect([...b.dates].sort()).toEqual(b.dates);
      expect(new Set(b.dates).size).toBe(b.dates.length);
      expect(b.source.startsWith('https://')).toBe(true);
    }
  });
});

describe('upcomingEvents', () => {
  it('el próximo anuncio de cada banco, del más cercano al más lejano', () => {
    const ev = upcomingEvents(utc('2026-12-06T10:00:00Z'));
    expect(ev.map((e) => [e.bank.id, e.at])).toEqual([
      ['fed', utc('2026-12-09T19:00:00Z')],
      ['ecb', utc('2026-12-17T13:15:00Z')],
    ]);
  });
  it('se sigue enseñando unas horas después del anuncio y luego pasa al siguiente', () => {
    const fedAt = utc('2026-12-09T19:00:00Z');
    expect(upcomingEvents(fedAt + SHOW_AFTER_MS - 1)[0]).toMatchObject({ at: fedAt });
    const next = upcomingEvents(fedAt + SHOW_AFTER_MS).find((e) => e.bank.id === 'fed');
    expect(next?.at).toBe(utc('2027-01-27T19:00:00Z'));
  });
  it('un banco sin fechas futuras no sale; sin ninguno, lista vacía (la sección se oculta)', () => {
    const old: Bank = { ...BANKS[0], dates: ['2020-01-29'] };
    expect(upcomingEvents(utc('2026-12-06T00:00:00Z'), [old])).toEqual([]);
  });
});

describe('banksRunningOut', () => {
  it('avisa cuando a un banco le quedan menos de 60 días de fechas', () => {
    const b: Bank = { ...BANKS[1], dates: ['2027-01-14'] };
    expect(banksRunningOut(utc('2026-12-06T00:00:00Z'), 60, [b])).toEqual(['ecb']);
    expect(banksRunningOut(utc('2026-10-01T00:00:00Z'), 60, [b])).toEqual([]);
  });
});

describe('formatEventWhen (en la hora del dispositivo)', () => {
  // La hora depende de la zona del equipo que corre los tests: se comprueba la forma, no la hora.
  it('cercano: "mañana / el mié hacia las…"; lejano: con fecha; pasado: "anunciado"', () => {
    const at = utc('2026-12-09T19:00:00Z');
    expect(formatEventWhen(at, at - 3 * 86400_000)).toMatch(/^el \S+ hacia las \d\d:\d\d$/);
    expect(formatEventWhen(at, at - 20 * 3600_000)).toMatch(/^(mañana|hoy) hacia las \d\d:\d\d$/);
    // Mediodía UTC: es el día 9 en cualquier zona de −11 a +11.
    const noon = utc('2026-12-09T12:00:00Z');
    expect(formatEventWhen(noon, noon - 10 * 86400_000)).toMatch(/^[a-zé]+ 9 dic, hacia las \d\d:\d\d$/);
    expect(formatEventWhen(noon, noon + 60_000)).toMatch(/^hoy, anunciado hacia las \d\d:\d\d$/);
    // Tres horas después puede haber cambiado el día del usuario: "hoy" o "ayer", nunca otra cosa.
    expect(formatEventWhen(at, at + SHOW_AFTER_MS - 1)).toMatch(/^(hoy|ayer), anunciado hacia las \d\d:\d\d$/);
  });
  it('anuncio de ayer (otro día del calendario): dice "ayer"', () => {
    const noon = utc('2026-12-09T12:00:00Z');
    expect(formatEventWhen(noon, noon + 86400_000)).toMatch(/^ayer, anunciado/);
  });
});
