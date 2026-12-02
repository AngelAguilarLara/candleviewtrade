import { describe, expect, it } from 'vitest';
import { lastClose, marketStatus, nyTime, US_HOLIDAYS_UNTIL, usCandleCloseAt, usSession } from './marketHours';

const utc = (s: string) => Date.parse(s);

describe('nyTime', () => {
  it('convierte la hora de Nueva York a UTC con y sin horario de verano', () => {
    expect(nyTime(2026, 12, 2, 9 * 60 + 30)).toBe(utc('2026-12-02T14:30:00Z')); // invierno (UTC−5)
    expect(nyTime(2026, 7, 1, 9 * 60 + 30)).toBe(utc('2026-07-01T13:30:00Z')); // verano (UTC−4)
  });
});

describe('bolsa de EE. UU.', () => {
  it('abierta en sesión y cerrada fuera, con la próxima apertura/cierre', () => {
    // Miércoles 2 dic 2026, 15:00 UTC = 10:00 NY → abierta hasta las 16:00 NY (21:00 UTC).
    expect(marketStatus('us', utc('2026-12-02T15:00:00Z'))).toEqual({ open: true, next: utc('2026-12-02T21:00:00Z') });
    // Antes de abrir: abre hoy a las 9:30.
    expect(marketStatus('us', utc('2026-12-02T12:00:00Z'))).toMatchObject({ open: false, next: utc('2026-12-02T14:30:00Z') });
    // Viernes 4 dic tras el cierre → lunes 7 dic 9:30 NY.
    expect(marketStatus('us', utc('2026-12-04T22:00:00Z'))).toMatchObject({ open: false, next: utc('2026-12-07T14:30:00Z') });
  });

  it('festivos y cierres a las 13:00', () => {
    // Navidad 2026 (viernes) cerrada → lunes 28.
    const xmas = marketStatus('us', utc('2026-12-25T16:00:00Z'));
    expect(xmas).toMatchObject({ open: false, next: utc('2026-12-28T14:30:00Z'), holiday: true });
    // 24 dic 2026: cierra a las 13:00 NY (18:00 UTC).
    expect(usSession(2026, 12, 24)!.close).toBe(utc('2026-12-24T18:00:00Z'));
    expect(marketStatus('us', utc('2026-12-24T18:30:00Z')).open).toBe(false);
  });

  it('velas ancladas a las 9:30 y recortadas al cierre', () => {
    // 1h: a las 10:00 NY la vela es 9:30–10:30.
    expect(usCandleCloseAt(utc('2026-12-02T15:00:00Z') / 1000, 3600)).toBe(utc('2026-12-02T15:30:00Z') / 1000);
    // Última vela de 1h: 15:30–16:00 (media hora).
    expect(usCandleCloseAt(utc('2026-12-02T20:45:00Z') / 1000, 3600)).toBe(utc('2026-12-02T21:00:00Z') / 1000);
    // 4h: 9:30–13:30 y 13:30–16:00.
    expect(usCandleCloseAt(utc('2026-12-02T19:00:00Z') / 1000, 14400)).toBe(utc('2026-12-02T21:00:00Z') / 1000);
    // Cerrada → null.
    expect(usCandleCloseAt(utc('2026-12-02T22:00:00Z') / 1000, 3600)).toBeNull();
  });

  it(`festivos cargados hasta ${US_HOLIDAYS_UNTIL}: renovar la lista a tiempo`, () => {
    // Recordatorio: este test falla desde octubre de 2027 para añadir los festivos de 2028.
    expect(Date.now() < Date.UTC(US_HOLIDAYS_UNTIL, 9, 1)).toBe(true);
  });
});

describe('divisas', () => {
  it('24 h de lunes a viernes: cierra el viernes a las 17:00 NY y abre el domingo a las 17:00', () => {
    // Miércoles → abierto hasta el viernes 4 dic 17:00 NY (22:00 UTC).
    expect(marketStatus('fx', utc('2026-12-02T03:00:00Z'))).toEqual({ open: true, next: utc('2026-12-04T22:00:00Z') });
    // Sábado → abre el domingo 6 dic 17:00 NY.
    expect(marketStatus('fx', utc('2026-12-05T12:00:00Z'))).toEqual({ open: false, next: utc('2026-12-06T22:00:00Z') });
    // Domingo por la mañana → cerrado; domingo 18:00 NY → abierto.
    expect(marketStatus('fx', utc('2026-12-06T15:00:00Z')).open).toBe(false);
    expect(marketStatus('fx', utc('2026-12-06T23:00:00Z')).open).toBe(true);
  });

  it('último cierre', () => {
    // Sábado 5 dic → viernes 4 dic 17:00 NY.
    expect(lastClose('fx', utc('2026-12-05T12:00:00Z'))).toBe(utc('2026-12-04T22:00:00Z'));
    // Bolsa el lunes 7 dic antes de abrir → viernes 4 dic 16:00 NY.
    expect(lastClose('us', utc('2026-12-07T12:00:00Z'))).toBe(utc('2026-12-04T21:00:00Z'));
    expect(lastClose('crypto')).toBeNull();
  });

  it('cripto siempre abierta', () => {
    expect(marketStatus('crypto')).toEqual({ open: true, next: null });
  });
});
