import { describe, expect, it } from 'vitest';
import { formatPercent, formatPrice, formatPriceCompact, formatVolume, precisionFromTickSize } from './price';

// Intl puede usar espacio fino (U+202F) o espacio duro antes de "%" o "M": normalizamos.
const norm = (s: string) => s.replace(/[  ]/g, ' ');

describe('precisionFromTickSize', () => {
  it.each([
    ['0.01000000', 2],
    ['1.00000000', 0],
    ['0.00000001', 8],
    ['0.10000000', 1],
    ['10.00000000', 0],
  ])('%s → %i', (tick, p) => expect(precisionFromTickSize(tick)).toBe(p));
});

describe('formatPrice (es-ES)', () => {
  it('usa punto de miles y coma decimal', () => {
    expect(formatPrice(67432.1, 2)).toBe('67.432,10');
  });
  it('agrupa también 4 cifras', () => {
    expect(formatPrice(1234.5, 2)).toBe('1.234,50');
  });
  it('respeta la precisión', () => {
    expect(formatPrice(0.5, 4)).toBe('0,5000');
  });
});

describe('formatPriceCompact', () => {
  it('precios diminutos: enteros (sin subíndices) y con 4 cifras significativas', () => {
    expect(formatPriceCompact(0.000012346, 8)).toBe('0,00001235');
    // Redondeo de verdad, no el binario cortado (0,00007 no es "0,00006999").
    expect(formatPriceCompact(0.00007, 8)).toBe('0,00007');
    expect(formatPriceCompact(0.0000999999, 10)).toBe('0,0001000000');
    expect(formatPriceCompact(-0.000012346, 8)).toBe('-0,00001235');
    expect(formatPriceCompact(0.00000352, 10)).toBe('0,00000352');
  });
  it('quita ceros finales de la parte significativa', () => {
    expect(formatPriceCompact(0.0000125, 8)).toBe('0,0000125');
  });
  it('con menos de 4 ceros, los decimales del mercado', () => {
    expect(formatPriceCompact(0.000512, 6)).toBe('0,000512');
  });
  it('precios normales igual que formatPrice', () => {
    expect(formatPriceCompact(67432.1, 2)).toBe('67.432,10');
  });
});

describe('formatPercent / formatVolume', () => {
  it('porcentaje con signo', () => {
    expect(norm(formatPercent(0.0123))).toBe('+1,23 %');
    expect(norm(formatPercent(-0.05))).toBe('-5,00 %');
  });
  it('volumen compacto', () => {
    expect(norm(formatVolume(1_200_000))).toBe('1,2 M');
  });
  it('miles de millones como "mil M" (no "1218,7 M")', () => {
    expect(norm(formatVolume(1_218_700_000))).toBe('1,2 mil M');
    expect(norm(formatVolume(999_960_000))).toBe('1 mil M');
    expect(norm(formatVolume(999_000_000))).toBe('999 M');
    expect(norm(formatVolume(250_000_000_000))).toBe('250 mil M');
    expect(norm(formatVolume(3_400_000_000_000))).toBe('3,4 B');
  });
});
