import { describe, expect, it } from 'vitest';
import { easter, lastClose, marketStatus, nyTime, usCandleCloseAt, usHolidays, usSession, fxClosedEnd, fxTradingCandles } from './marketHours';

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

  it('festivos calculados = calendario oficial de NYSE 2026 y 2027 (sin lista que caduque)', () => {
    const official = {
      2026: ['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25'],
      2027: ['2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'],
    };
    expect([...usHolidays(2026).closed].sort()).toEqual(official[2026]);
    expect([...usHolidays(2027).closed].sort()).toEqual(official[2027]);
    expect([...usHolidays(2026).early].sort()).toEqual(['2026-11-27', '2026-12-24']);
    expect([...usHolidays(2027).early].sort()).toEqual(['2027-11-26']);
  });

  it('reglas en otros años: Año Nuevo en sábado no cierra el 31-dic; 3-jul a las 13:00', () => {
    // 2022-01-01 fue sábado: NYSE abrió el viernes 31-dic-2021.
    expect(usHolidays(2021).closed.has('2021-12-31')).toBe(false);
    expect(usHolidays(2022).closed.has('2021-12-31')).toBe(false);
    // 2025: 3-jul jueves a las 13:00, Viernes Santo 18-abr, Juneteenth jueves.
    const y25 = usHolidays(2025);
    expect(y25.early.has('2025-07-03')).toBe(true);
    expect(y25.closed.has('2025-04-18')).toBe(true);
    expect(y25.closed.has('2025-06-19')).toBe(true);
    // 2028: Navidad en lunes; Viernes Santo 14-abr.
    const y28 = usHolidays(2028);
    expect(y28.closed.has('2028-12-25')).toBe(true);
    expect(y28.closed.has('2028-04-14')).toBe(true);
  });

  it('Domingo de Pascua', () => {
    expect(easter(2024)).toEqual([3, 31]);
    expect(easter(2026)).toEqual([4, 5]);
    expect(easter(2027)).toEqual([3, 28]);
    expect(easter(2038)).toEqual([4, 25]);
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

  it('Navidad y Año Nuevo: cerrado del día anterior a las 17:00 NY hasta que abre el siguiente día de mercado', () => {
    // 25-dic-2026 es viernes: cierra el jueves 24 a las 17:00 NY (22:00 UTC) y abre el domingo 27 a las 17:00.
    expect(marketStatus('fx', utc('2026-12-24T15:00:00Z'))).toEqual({ open: true, next: utc('2026-12-24T22:00:00Z') });
    expect(marketStatus('fx', utc('2026-12-25T12:00:00Z'))).toEqual({ open: false, next: utc('2026-12-27T22:00:00Z'), holiday: true });
    // 1-ene-2027 también es viernes.
    expect(marketStatus('fx', utc('2027-01-01T12:00:00Z'))).toEqual({ open: false, next: utc('2027-01-03T22:00:00Z'), holiday: true });
    expect(lastClose('fx', utc('2026-12-26T12:00:00Z'))).toBe(utc('2026-12-24T22:00:00Z'));
    // 1-ene-2030 es martes: cierra el lunes 31 a las 17:00 NY y abre el martes 1 a las 17:00.
    expect(marketStatus('fx', utc('2030-01-01T12:00:00Z'))).toEqual({ open: false, next: utc('2030-01-01T22:00:00Z'), holiday: true });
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

describe('divisas: velas con el mercado cerrado (Twelve Data las da en fin de semana)', () => {
  const H = 3600;
  const s = (iso: string) => utc(iso) / 1000;
  const hourly = (fromIso: string, n: number, step = H) => Array.from({ length: n }, (_, i) => ({ time: s(fromIso) + i * step }));
  const iso = (c: { time: number }) => new Date(c.time * 1000).toISOString().slice(0, 16);

  it('1 h, invierno: fuera del viernes 22:00 UTC al domingo 22:00 UTC', () => {
    // Viernes 4 dic 20:00 UTC → lunes 7 dic 01:00 UTC (54 velas).
    const kept = fxTradingCandles(hourly('2026-12-04T20:00:00Z', 54), H).map(iso);
    expect(kept).toEqual(['2026-12-04T20:00', '2026-12-04T21:00', '2026-12-06T22:00', '2026-12-06T23:00', '2026-12-07T00:00', '2026-12-07T01:00']);
  });

  it('1 h, verano (horario de verano en NY): cierra y abre a las 21:00 UTC', () => {
    const kept = fxTradingCandles(hourly('2026-07-17T19:00:00Z', 52), H).map(iso);
    expect(kept).toEqual(['2026-07-17T19:00', '2026-07-17T20:00', '2026-07-19T21:00', '2026-07-19T22:00']);
  });

  it('4 h: se queda la vela que toca la apertura o el cierre', () => {
    const kept = fxTradingCandles(hourly('2026-12-04T16:00:00Z', 18, 4 * H), 4 * H).map(iso);
    // Viernes 16:00 y 20:00 (abierto hasta las 22:00); domingo 20:00 (abre a las 22:00) y lo que sigue.
    expect(kept.slice(0, 3)).toEqual(['2026-12-04T16:00', '2026-12-04T20:00', '2026-12-06T20:00']);
    expect(kept).not.toContain('2026-12-05T12:00');
  });

  it('1 día: fuera sábados, domingos, 25-dic y 1-ene', () => {
    const days = hourly('2026-12-24T00:00:00Z', 12, 86_400);
    const kept = fxTradingCandles(days, 86_400).map((c) => iso(c).slice(0, 10));
    expect(kept).toEqual(['2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04']);
  });

  it('Navidad entre semana: cierra el día anterior a las 17:00 NY', () => {
    const kept = fxTradingCandles(hourly('2026-12-24T20:00:00Z', 4), H).map(iso);
    expect(kept).toEqual(['2026-12-24T20:00', '2026-12-24T21:00']);
  });

  it('1 semana: no se toca', () => {
    const weeks = hourly('2026-11-30T00:00:00Z', 3, 7 * 86_400);
    expect(fxTradingCandles(weeks, 7 * 86_400)).toBe(weeks);
  });

  it('1 m: se cuenta por horas y corta justo en el cierre', () => {
    const kept = fxTradingCandles(hourly('2026-12-04T21:58:00Z', 4, 60), 60).map(iso);
    expect(kept).toEqual(['2026-12-04T21:58', '2026-12-04T21:59']);
    const sunday = fxTradingCandles(hourly('2026-12-06T21:58:00Z', 4, 60), 60).map(iso);
    expect(sunday).toEqual(['2026-12-06T22:00', '2026-12-06T22:01']);
  });

  it('fxClosedEnd: con el mercado cerrado justo antes, el último cierre', () => {
    expect(fxClosedEnd(utc('2026-12-06T22:00:00Z'))).toBe(utc('2026-12-04T22:00:00Z')); // apertura del domingo
    expect(fxClosedEnd(utc('2026-12-05T12:00:00Z'))).toBe(utc('2026-12-04T22:00:00Z')); // sábado
    expect(fxClosedEnd(utc('2026-12-02T12:00:00Z'))).toBeNull(); // miércoles
    expect(fxClosedEnd(utc('2026-12-04T22:00:00Z'))).toBeNull(); // justo en el cierre: lo anterior está abierto
  });
});

