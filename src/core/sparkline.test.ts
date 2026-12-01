import { describe, expect, it } from 'vitest';
import { sparklineGeometry, sparklinePoints } from './sparkline';

describe('sparklinePoints', () => {
  it('menos de 2 puntos → vacío', () => {
    expect(sparklinePoints([], 60, 20)).toBe('');
    expect(sparklinePoints([5], 60, 20)).toBe('');
  });

  it('escala al alto con margen (y invertida: máximo arriba)', () => {
    expect(sparklinePoints([1, 3, 2], 60, 20, 2)).toBe('0,18 30,2 60,10');
  });

  it('serie plana → línea centrada', () => {
    expect(sparklinePoints([4, 4], 10, 20)).toBe('0,10 10,10');
  });

  it('la referencia entra en la escala', () => {
    // valores 2..3, ref 1 → el rango pasa a 1..3
    const g = sparklineGeometry([2, 3], 10, 20, { pad: 0, ref: 1 });
    expect(g.points).toBe('0,10 10,0');
    expect(g.refY).toBe(20);
  });
});
