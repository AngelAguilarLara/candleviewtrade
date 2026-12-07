import { describe, expect, it } from 'vitest';
import { practiceFor, PRACTICE_LESSONS, type PracticeData } from './practice';
import type { Reading, SignalReport } from './signals';
import type { Candle } from './types';

const candle = (open: number, close: number): Candle => ({ time: 1_765_000_800, open, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1, close, volume: 5 });
const reading = (r: Partial<Reading> & Pick<Reading, 'id' | 'lean'>): Reading => ({
  indicator: 'x',
  headline: 'Titular',
  why: 'Porque sí.',
  caveat: '',
  glossary: 'rsi',
  ...r,
});
const data = (over: Partial<SignalReport> = {}): PracticeData => ({
  market: 'SOL/USDT',
  precision: 2,
  report: {
    asOf: 1_765_000_800,
    last: candle(100, 101),
    timeframe: '1h',
    bars: 500,
    summary: { lean: 'none', slight: false, title: '', detail: '' },
    readings: [],
    unavailable: [],
    notes: [],
    move: null,
    ...over,
  },
});
const right = (p: ReturnType<typeof practiceFor>) => p!.options.filter((o) => o.correct).map((o) => o.label);

describe('práctica con el gráfico abierto', () => {
  it('vela: subió, bajó o igual (a los decimales que se ven)', () => {
    expect(right(practiceFor('vela', data()))[0]).toMatch(/^Subió/);
    expect(right(practiceFor('vela', data({ last: candle(101, 100) })))[0]).toMatch(/^Bajó/);
    expect(right(practiceFor('vela', data({ last: candle(100, 100.001) })))[0]).toMatch(/igual/);
    expect(practiceFor('vela', data())!.explain).toContain('100,00');
  });

  it('RSI: usa la zona de la lectura (cortes 80/20 en tendencia) y lo explica', () => {
    const p = practiceFor('rsi', data({ readings: [reading({ id: 'rsi', lean: 'neutral', zone: { at: 'mid', num: 75, cuts: [30, 80] } })] }));
    expect(right(p)[0]).toMatch(/^Zona media/);
    expect(p!.explain).toContain('30 y 80');
  });

  it('RSI: no muestra "70" si en realidad es 69,6 (zona media)', () => {
    const p = practiceFor('rsi', data({ readings: [reading({ id: 'rsi', lean: 'neutral', zone: { at: 'mid', num: 69.6, cuts: [30, 70] } })] }));
    expect(p!.question).toContain('69,6');
  });

  it('volumen: corte de la lectura (×2 en velas cortas)', () => {
    const p = practiceFor('volumen', data({ timeframe: '1m', readings: [reading({ id: 'volume', lean: 'neutral', zone: { at: 'mid', num: 1.7, cuts: [0.7, 2] } })] }));
    expect(right(p)[0]).toBe('Más o menos normal');
    expect(p!.explain).toContain('ruido');
  });

  it('volumen: no muestra "1,5" si en realidad es 1,46', () => {
    const p = practiceFor('volumen', data({ readings: [reading({ id: 'volume', lean: 'neutral', zone: { at: 'mid', num: 1.46, cuts: [0.7, 1.5] } })] }));
    expect(p!.question).toContain('1,46');
  });

  it('tendencia según la lectura; sin la lectura necesaria, sin práctica', () => {
    expect(right(practiceFor('tendencia', data({ readings: [reading({ id: 'trend', lean: 'down' })] })))).toEqual(['Hacia abajo']);
    expect(practiceFor('tendencia', data())).toBeNull();
    expect(practiceFor('rsi', data())).toBeNull();
    expect(practiceFor('riesgo', data())).toBeNull();
    expect(practiceFor('temporalidad', data())).toBeNull();
  });

  it('cada pregunta tiene exactamente una respuesta correcta', () => {
    const full = data({
      readings: [
        reading({ id: 'trend', lean: 'neutral' }),
        reading({ id: 'rsi', lean: 'up', zone: { at: 'low', num: 22, cuts: [30, 70] } }),
        reading({ id: 'volume', lean: 'up', zone: { at: 'high', num: 2.4, cuts: [0.7, 1.5] } }),
      ],
    });
    for (const id of PRACTICE_LESSONS) expect(right(practiceFor(id, full))).toHaveLength(1);
  });
});
