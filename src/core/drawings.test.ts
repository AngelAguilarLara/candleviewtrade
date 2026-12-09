import { describe, expect, it } from 'vitest';
import { distancePct, lineSide, MAX_LINES_PER_MARKET, nearestLine, nudgeStep, roundPrice, snapPrice, validLines } from './drawings';

describe('lineSide (techo o suelo)', () => {
  it('por encima del precio es techo; por debajo, suelo', () => {
    expect(lineSide(110, 100)).toBe('techo');
    expect(lineSide(90, 100)).toBe('suelo');
  });
  it('no cambia de nombre mientras el precio ronda la línea; sí al cruzarla con margen', () => {
    expect(lineSide(100, 100.02, 'techo')).toBe('techo');
    expect(lineSide(100, 99.98, 'suelo')).toBe('suelo');
    expect(lineSide(100, 100.2, 'techo')).toBe('suelo');
    expect(lineSide(100, 99.8, 'suelo')).toBe('techo');
  });
});

describe('snapPrice (imán)', () => {
  const c = [
    { price: 105, y: 50 },
    { price: 95, y: 150 },
    { price: 99, y: null },
  ];
  it('elige el candidato más cercano dentro del margen', () => {
    expect(snapPrice(56, c, 10)).toBe(105);
    expect(snapPrice(141, c, 10)).toBe(95);
  });
  it('fuera del margen no hay imán', () => {
    expect(snapPrice(100, c, 10)).toBeNull();
  });
});

describe('nearestLine', () => {
  it('la más cercana, no la primera dentro del margen', () => {
    const lines = [
      { id: 'a', y: 100 },
      { id: 'b', y: 108 },
      { id: 'c', y: null },
    ];
    expect(nearestLine(106, lines, 22)).toBe('b');
    expect(nearestLine(200, lines, 22)).toBeNull();
  });
});

describe('nudgeStep y distancePct', () => {
  it('0,1 % del precio, como mínimo un tick', () => {
    expect(nudgeStep(64000, 2)).toBeCloseTo(64);
    expect(nudgeStep(0.5, 2)).toBe(0.01);
  });
  it('distancia en % con signo', () => {
    expect(distancePct(110, 100)).toBeCloseTo(10);
    expect(distancePct(90, 100)).toBeCloseTo(-10);
  });
});

describe('validLines', () => {
  it('descarta entradas rotas y repetidas, y respeta el tope', () => {
    const raw = [
      { id: 'a', price: 10, createdAt: 1 },
      { id: 'a', price: 11 },
      { id: 'b', price: Number.NaN },
      { id: 'c', price: -1 },
      null,
      { id: 'd', price: 12 },
    ];
    expect(validLines(raw).map((l) => l.id)).toEqual(['a', 'd']);
    expect(validLines('x')).toEqual([]);
    const many = Array.from({ length: 30 }, (_, i) => ({ id: String(i), price: 1 + i }));
    expect(validLines(many)).toHaveLength(MAX_LINES_PER_MARKET);
  });
});

describe('roundPrice', () => {
  it('redondea a los decimales del mercado, y sin ellos lo deja igual', () => {
    expect(roundPrice(48975.735371, 2)).toBe(48975.74);
    expect(roundPrice(1.0852316, 5)).toBe(1.08523);
    expect(roundPrice(1.0852316, null)).toBe(1.0852316);
  });
});
