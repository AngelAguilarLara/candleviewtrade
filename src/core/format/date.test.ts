import { describe, expect, it } from 'vitest';
import { formatDataTime } from './date';

describe('formatDataTime', () => {
  it('hoy → solo la hora; otro día → fecha y hora', () => {
    const now = new Date(2026, 11, 1, 20, 0).getTime();
    expect(formatDataTime(new Date(2026, 11, 1, 14, 32).getTime(), now)).toBe('14:32');
    expect(formatDataTime(new Date(2026, 10, 28, 9, 5).getTime(), now)).toBe('28 nov 09:05');
  });
});
