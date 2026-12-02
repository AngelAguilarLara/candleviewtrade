import { describe, expect, it } from 'vitest';
import { formatDataTime, formatWhen } from './date';

describe('formatWhen', () => {
  it('hoy, mañana, día de la semana', () => {
    const now = new Date(2026, 11, 2, 10, 0).getTime(); // miércoles
    expect(formatWhen(new Date(2026, 11, 2, 15, 30).getTime(), now)).toBe('hoy a las 15:30');
    expect(formatWhen(new Date(2026, 11, 3, 15, 30).getTime(), now)).toBe('mañana a las 15:30');
    expect(formatWhen(new Date(2026, 11, 7, 15, 30).getTime(), now)).toBe('el lun a las 15:30');
  });
});

describe('formatDataTime', () => {
  it('hoy → solo la hora; otro día → fecha y hora', () => {
    const now = new Date(2026, 11, 1, 20, 0).getTime();
    expect(formatDataTime(new Date(2026, 11, 1, 14, 32).getTime(), now)).toBe('14:32');
    expect(formatDataTime(new Date(2026, 10, 28, 9, 5).getTime(), now)).toBe('28 nov 09:05');
    expect(formatDataTime(new Date(2026, 10, 30, 23, 58).getTime(), now)).toBe('ayer 23:58');
    // 1 de enero: "ayer" es el 31 de diciembre del año anterior.
    expect(formatDataTime(new Date(2026, 11, 31, 22, 0).getTime(), new Date(2027, 0, 1, 8).getTime())).toBe('ayer 22:00');
  });
});
