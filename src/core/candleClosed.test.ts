import { describe, expect, it } from 'vitest';
import { candleEndsAt, candleStartAt, closedCandles, isCandleClosed, untilProvisional } from './candleClosed';

const s = (iso: string) => Date.parse(iso) / 1000;
const H = 3600;
const D = 86400;
const W = 7 * D;

describe('vela cerrada por reloj', () => {
  it('cripto: termina a time + intervalo, con el límite exacto incluido', () => {
    const t = s('2026-12-02T14:00:00Z');
    expect(isCandleClosed('crypto', H, t, t + H - 1)).toBe(false);
    expect(isCandleClosed('crypto', H, t, t + H)).toBe(true);
  });

  it('bolsa 1h: la última vela de la sesión (15:30 NY) dura 30 min', () => {
    const t = s('2026-12-02T20:30:00Z'); // 15:30 NY (invierno)
    expect(candleEndsAt('us', H, t)).toBe(s('2026-12-02T21:00:00Z'));
    expect(isCandleClosed('us', H, t, s('2026-12-02T21:00:00Z'))).toBe(true);
    expect(isCandleClosed('us', H, t, s('2026-12-02T20:59:00Z'))).toBe(false);
  });

  it('bolsa 1h normal: termina una hora después', () => {
    const t = s('2026-12-02T14:30:00Z'); // 9:30 NY
    expect(candleEndsAt('us', H, t)).toBe(t + H);
  });

  it('bolsa diaria: termina con el cierre de ese día (fecha a medianoche UTC)', () => {
    const t = s('2026-12-02T00:00:00Z');
    expect(candleEndsAt('us', D, t)).toBe(s('2026-12-02T21:00:00Z'));
    // Mismo día a las 18:00 UTC: sesión abierta → la vela diaria sigue en curso.
    expect(isCandleClosed('us', D, t, s('2026-12-02T18:00:00Z'))).toBe(false);
    // Cierre a las 13:00 NY el 24 de diciembre.
    expect(candleEndsAt('us', D, s('2026-12-24T00:00:00Z'))).toBe(s('2026-12-24T18:00:00Z'));
  });

  it('bolsa semanal: un miércoles por la noche con la bolsa cerrada la vela de la semana sigue abierta', () => {
    const monday = s('2026-11-30T00:00:00Z');
    expect(isCandleClosed('us', W, monday, s('2026-12-02T23:00:00Z'))).toBe(false);
    // Termina el viernes 4 a las 16:00 NY.
    expect(candleEndsAt('us', W, monday)).toBe(s('2026-12-04T21:00:00Z'));
    expect(isCandleClosed('us', W, monday, s('2026-12-05T10:00:00Z'))).toBe(true);
  });

  it('bolsa semanal con viernes festivo: termina el último día hábil', () => {
    const monday = s('2026-12-21T00:00:00Z'); // 25 dic (viernes) festivo, 24 cierra a las 13:00
    expect(candleEndsAt('us', W, monday)).toBe(s('2026-12-24T18:00:00Z'));
  });

  it('divisas: en fin de semana la última vela horaria del viernes ya está cerrada', () => {
    const t = s('2026-12-04T21:00:00Z'); // viernes 16:00 NY
    expect(isCandleClosed('fx', H, t, s('2026-12-05T12:00:00Z'))).toBe(true);
  });

  it('closedCandles quita solo la última si sigue en curso', () => {
    const c = [{ time: 0 }, { time: 60 }, { time: 120 }];
    expect(closedCandles(c, 'crypto', 60, 150)).toHaveLength(2);
    expect(closedCandles(c, 'crypto', 60, 180)).toHaveLength(3);
    expect(closedCandles([], 'crypto', 60, 180)).toHaveLength(0);
  });
});

describe('margen para datos que llegan tarde', () => {
  it('la última vela no se da por cerrada hasta pasado el margen', () => {
    const c = [{ time: 0 }, { time: 3600 }];
    // Termina a las 7200 s: sin margen ya está cerrada; con 90 s de margen, aún no.
    expect(closedCandles(c, 'crypto', 3600, 7200)).toHaveLength(2);
    expect(closedCandles(c, 'crypto', 3600, 7200, 90)).toHaveLength(1);
    expect(closedCandles(c, 'crypto', 3600, 7290, 90)).toHaveLength(2);
  });
});

describe('candleStartAt (en qué vela cae una operación)', () => {
  it('bolsa 1h: anclada a las 9:30 NY; fuera de sesión no hay vela', () => {
    expect(candleStartAt('us', H, s('2026-12-02T15:10:00Z'))).toBe(s('2026-12-02T14:30:00Z')); // 10:10 NY
    expect(candleStartAt('us', H, s('2026-12-02T20:45:00Z'))).toBe(s('2026-12-02T20:30:00Z')); // última, corta
    expect(candleStartAt('us', H, s('2026-12-02T21:05:00Z'))).toBeNull(); // 16:05 NY: cerrada
    expect(candleStartAt('us', H, s('2026-12-05T15:00:00Z'))).toBeNull(); // sábado
  });

  it('diaria y semanal como Twelve Data (00:00 UTC; semana desde el lunes)', () => {
    expect(candleStartAt('us', D, s('2026-12-02T20:00:00Z'))).toBe(s('2026-12-02T00:00:00Z'));
    expect(candleStartAt('fx', D, s('2026-12-02T23:30:00Z'))).toBe(s('2026-12-02T00:00:00Z'));
    expect(candleStartAt('us', W, s('2026-12-03T15:00:00Z'))).toBe(s('2026-11-30T00:00:00Z')); // jueves → lunes 30
    expect(candleStartAt('fx', W, s('2026-11-30T00:00:00Z'))).toBe(s('2026-11-30T00:00:00Z'));
  });

  it('divisas intradía: múltiplos del intervalo', () => {
    expect(candleStartAt('fx', 15 * 60, s('2026-12-02T10:07:30Z'))).toBe(s('2026-12-02T10:00:00Z'));
  });
});

describe('untilProvisional (rellenos sin operaciones)', () => {
  const v = (time: number, provisional?: true) => ({ time, provisional });
  it('sin rellenos devuelve lo mismo', () => {
    const xs = [v(1), v(2), v(3)];
    expect(untilProvisional(xs)).toBe(xs);
  });
  it('corta en el primer relleno, aunque haya velas reales detrás', () => {
    expect(untilProvisional([v(1), v(2), v(3, true), v(4)]).map((c) => c.time)).toEqual([1, 2]);
  });
});
