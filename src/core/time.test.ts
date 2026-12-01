import { describe, expect, it } from 'vitest';
import { fromChartTime, toChartTime, tzOffsetSeconds } from './time';

const winter = Date.UTC(2026, 0, 15, 12) / 1000; // 15 ene 2026 12:00 UTC
const summer = Date.UTC(2026, 6, 15, 12) / 1000; // 15 jul 2026 12:00 UTC

describe('desfase de zona horaria', () => {
  it('Madrid: +1 h en invierno, +2 h en verano', () => {
    expect(tzOffsetSeconds(winter, 'Europe/Madrid')).toBe(3600);
    expect(tzOffsetSeconds(summer, 'Europe/Madrid')).toBe(7200);
  });
  it('Ciudad de México: -6 h', () => {
    expect(tzOffsetSeconds(winter, 'America/Mexico_City')).toBe(-21600);
  });
  it('UTC: 0', () => {
    expect(tzOffsetSeconds(winter, 'UTC')).toBe(0);
  });
  it('la medianoche local cae en múltiplo de día en tiempo de gráfico', () => {
    const madridMidnight = Date.UTC(2026, 0, 14, 23) / 1000; // 00:00 en Madrid
    expect(toChartTime(madridMidnight, 'Europe/Madrid') % 86400).toBe(0);
  });
  it('ida y vuelta', () => {
    for (const t of [winter, summer]) {
      for (const tz of ['Europe/Madrid', 'America/Mexico_City', 'Asia/Kolkata']) {
        expect(fromChartTime(toChartTime(t, tz), tz)).toBe(t);
      }
    }
  });
});
