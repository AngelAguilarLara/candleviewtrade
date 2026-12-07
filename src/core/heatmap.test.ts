import { describe, expect, it } from 'vitest';
import { heatLevel, heatmapTiles, heatSummary } from './heatmap';
import type { Ticker24h } from './types';

const t = (open: number, last: number, quoteVolume: number): Ticker24h => ({ open, last, high: last, low: open, quoteVolume });

describe('heatmapTiles (mapa del día)', () => {
  const map = new Map<string, Ticker24h>([
    ['BTCUSDT', t(100, 102, 9e9)],
    ['ETHUSDT', t(100, 95, 5e9)],
    ['USDCUSDT', t(1, 1, 8e9)], // dólar digital: fuera
    ['BTCUPUSDT', t(1, 2, 7e9)], // apalancado: fuera
    ['ETHBTC', t(1, 1.1, 6e9)], // no es en USDT: fuera
    ['SOLUSDT', t(100, 100.1, 1e9)],
    ['DEADUSDT', t(0, 1, 1e9)], // apertura a cero (dato roto): fuera
    ['ZEROUSDT', t(1, 1, 0)], // sin actividad: fuera
    ['NVDABUSDT', t(100, 103, 9e9)], // acción tokenizada: fuera
    ['BNBUSDT', t(100, 101, 1)], // BNB acaba en B pero es cripto: dentro
    ['NEWUSDUSDT', { open: 1, last: 1.001, high: 1.002, low: 0.999, quoteVolume: 9e9 }], // dólar digital no listado: fuera
  ]);

  it('solo monedas en USDT, sin dólares digitales ni apalancados ni datos rotos, por volumen', () => {
    expect(heatmapTiles(map).map((x) => x.base)).toEqual(['BTC', 'ETH', 'SOL', 'BNB']);
  });

  it('cambio y nivel de color', () => {
    const [btc, eth, sol] = heatmapTiles(map);
    expect(btc.pct).toBeCloseTo(0.02, 9);
    expect(btc.level).toBe(2);
    expect(eth.level).toBe(-3);
    expect(sol.level).toBe(0);
  });

  it('se queda con las N primeras', () => {
    expect(heatmapTiles(map, 2)).toHaveLength(2);
  });

  it('resumen: suben, bajan y casi sin cambios', () => {
    expect(heatSummary(heatmapTiles(map))).toEqual({ up: 2, down: 1, flat: 1 });
  });
});

describe('heatLevel', () => {
  it('cortes simétricos', () => {
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(0.004)).toBe(0);
    expect(heatLevel(0.005)).toBe(1);
    expect(heatLevel(-0.03)).toBe(-2);
    expect(heatLevel(0.08)).toBe(3);
    expect(heatLevel(-0.08)).toBe(-3);
  });
});
