import { describe, expect, it } from 'vitest';
import { candleCloseAt, change24h, formatCountdown, rangePosition, vwapDiff } from './stats';

describe('change24h', () => {
  it('absoluto y fracción; sin apertura → null', () => {
    expect(change24h(110, 100)).toEqual({ abs: 10, pct: 0.1 });
    expect(change24h(90, 100)!.pct).toBeCloseTo(-0.1);
    expect(change24h(90, 0)).toBeNull();
    expect(change24h(null, 100)).toBeNull();
  });
});

describe('rangePosition', () => {
  it('acotada a 0–1 y rango nulo en el centro', () => {
    expect(rangePosition(150, 100, 200)).toBe(0.5);
    expect(rangePosition(50, 100, 200)).toBe(0);
    expect(rangePosition(250, 100, 200)).toBe(1);
    expect(rangePosition(100, 100, 100)).toBe(0.5);
  });
});

describe('vwapDiff', () => {
  it('fracción frente al precio medio', () => {
    expect(vwapDiff(102, 100)).toBeCloseTo(0.02);
    expect(vwapDiff(102, 0)).toBeNull();
  });
});

describe('candleCloseAt', () => {
  it('siguiente múltiplo del intervalo, también justo en el cambio de vela', () => {
    expect(candleCloseAt(120, 60)).toBe(180); // en el segundo exacto de apertura
    expect(candleCloseAt(179, 60)).toBe(180);
    expect(candleCloseAt(3599, 3600)).toBe(3600);
    expect(candleCloseAt(86400 * 3 + 5, 86400)).toBe(86400 * 4);
  });

  it('semanal: cierra el lunes 00:00 UTC', () => {
    // Miércoles 2 dic 2026 08:00 UTC → lunes 7 dic 2026 00:00 UTC.
    const now = Date.UTC(2026, 11, 2, 8) / 1000;
    expect(candleCloseAt(now, 604800)).toBe(Date.UTC(2026, 11, 7) / 1000);
    // Justo el lunes a las 00:00 empieza una semana nueva.
    expect(candleCloseAt(Date.UTC(2026, 11, 7) / 1000, 604800)).toBe(Date.UTC(2026, 11, 14) / 1000);
  });
});

describe('formatCountdown', () => {
  it('mm:ss, hh:mm:ss y días', () => {
    expect(formatCountdown(299)).toBe('04:59');
    expect(formatCountdown(3 * 3600 + 12 * 60 + 9)).toBe('03:12:09');
    expect(formatCountdown(2 * 86400 + 4 * 3600 + 12 * 60 + 9)).toBe('2 d 04:12:09');
    expect(formatCountdown(-5)).toBe('00:00');
  });
});
