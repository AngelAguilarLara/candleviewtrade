import { describe, expect, it } from 'vitest';
import { practiceFor, PRACTICE_LESSONS, type PracticeData } from './practice';
import type { Reading, SignalReport } from './signals';
import type { Candle } from './types';
import { bodySize, findShapes } from './candleShapes';

/** Velas de prueba: lateral, un doji, una caída con martillo y otra caída con envolvente de subida. */
function shapeCandles(): Candle[] {
  let t = 1_765_000_000;
  const k = (open: number, high: number, low: number, close: number): Candle => ({
    time: (t += 3600),
    open,
    high,
    low,
    close,
    volume: 1,
  });
  const out: Candle[] = [];
  const base = (n: number, p: number) => {
    for (let i = 0; i < n; i++) out.push(i % 2 ? k(p - 2, p + 5, p - 5, p + 2) : k(p + 2, p + 5, p - 5, p - 2));
  };
  const down = (n: number) => {
    for (let i = 0; i < n; i++) {
      const o = out[out.length - 1].close;
      out.push(k(o, o + 2, o - 8, o - 6));
    }
  };
  base(22, 100);
  out.push(k(100, 106, 94, 100.4)); // doji
  down(6);
  let p = out[out.length - 1].close;
  out.push(k(p - 1, p + 1.5, p - 13, p + 1)); // martillo
  down(6);
  p = out[out.length - 1].close;
  out.push(k(p, p + 1, p - 5, p - 4), k(p - 5, p + 3, p - 6, p + 2)); // envolvente de subida
  return out;
}
const shapeData = (tf: SignalReport['timeframe'] = '1h') => {
  const recent = shapeCandles();
  return data({ timeframe: tf, recent, shapes: findShapes(recent), lastBody: bodySize(recent, recent.length - 1) });
};

const candle = (open: number, close: number): Candle => ({
  time: 1_765_000_800,
  open,
  high: Math.max(open, close) + 1,
  low: Math.min(open, close) - 1,
  close,
  volume: 5,
});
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
    shapes: [],
    recent: [],
    lastBody: null,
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
    const p = practiceFor(
      'rsi',
      data({ readings: [reading({ id: 'rsi', lean: 'neutral', zone: { at: 'mid', num: 75, cuts: [30, 80] } })] }),
    );
    expect(right(p)[0]).toMatch(/^Zona media/);
    expect(p!.explain).toContain('30 y 80');
  });

  it('RSI: no muestra "70" si en realidad es 69,6 (zona media)', () => {
    const p = practiceFor(
      'rsi',
      data({ readings: [reading({ id: 'rsi', lean: 'neutral', zone: { at: 'mid', num: 69.6, cuts: [30, 70] } })] }),
    );
    expect(p!.question).toContain('69,6');
  });

  it('volumen: corte de la lectura (×2 en velas cortas)', () => {
    const p = practiceFor(
      'volumen',
      data({
        timeframe: '1m',
        readings: [reading({ id: 'volume', lean: 'neutral', zone: { at: 'mid', num: 1.7, cuts: [0.7, 2] } })],
      }),
    );
    expect(right(p)[0]).toBe('Más o menos normal');
    expect(p!.explain).toContain('ruido');
  });

  it('volumen: no muestra "1,5" si en realidad es 1,46', () => {
    const p = practiceFor(
      'volumen',
      data({
        readings: [reading({ id: 'volume', lean: 'neutral', zone: { at: 'mid', num: 1.46, cuts: [0.7, 1.5] } })],
      }),
    );
    expect(p!.question).toContain('1,46');
  });

  it('tendencia según la lectura; sin la lectura necesaria, sin práctica', () => {
    expect(right(practiceFor('tendencia', data({ readings: [reading({ id: 'trend', lean: 'down' })] })))).toEqual([
      'Hacia abajo',
    ]);
    expect(practiceFor('tendencia', data())).toBeNull();
    expect(practiceFor('rsi', data())).toBeNull();
    expect(practiceFor('riesgo', data())).toBeNull();
    expect(practiceFor('temporalidad', data())).toBeNull();
  });

  it('leer velas: detecta la forma real, la dibuja marcada y lo explica con números', () => {
    const d = shapeData();
    expect(d.report.shapes.map((s) => s.shape)).toEqual(
      expect.arrayContaining(['doji', 'martillo', 'envolvente-sube']),
    );
    const doji = practiceFor('doji', d)!;
    expect(right(doji)[0]).toMatch(/^Doji/);
    expect(doji.explain).toMatch(/solo el \d+ % de todo su recorrido/);
    expect(doji.candles!.list[doji.candles!.mark[0]].close).toBe(100.4);
    const ham = practiceFor('martillo-estrella', d)!;
    expect(right(ham)).toEqual(['Martillo']);
    expect(ham.question).toContain('venía bajando');
    expect(ham.options.map((o) => o.label)).toContain('Hombre colgado');
    const env = practiceFor('patrones', d)!;
    expect(right(env)).toEqual(['Una envolvente de subida']);
    expect(env.candles!.mark).toHaveLength(2);
    const body = practiceFor('cuerpo-mechas', d)!;
    expect(right(body)[0]).toMatch(/^Normal/);
    expect(body.explain).toContain('veces el cuerpo medio');
  });

  it('leer velas: «Ver en el gráfico» apunta a la vela marcada con su nombre', () => {
    const d = shapeData();
    const doji = practiceFor('doji', d)!;
    expect(doji.focus).toEqual({ time: doji.candles!.list[doji.candles!.mark[0]].time, label: 'Doji' });
    const env = practiceFor('patrones', d)!;
    expect(env.focus!.time).toBe(env.candles!.list[env.candles!.mark[1]].time);
    expect(env.focus!.label).toBe('Envolvente de subida');
    expect(practiceFor('martillo-estrella', d)!.focus!.label).toBe('Martillo');
    expect(practiceFor('vela', d)!.focus).toBeUndefined();
  });

  it('cuerpo: no dice «1,5 veces» si en realidad es 1,46 (normal)', () => {
    const d = shapeData();
    d.report.lastBody = { size: 'normal', bodyX: 1.46 };
    const p = practiceFor('cuerpo-mechas', d)!;
    expect(right(p)[0]).toMatch(/^Normal/);
    expect(p.explain).toContain('1,46 veces');
    expect(p.explain).toContain('pequeño hasta 0,5');
  });

  it('leer velas: sin esa forma en las últimas velas no hay práctica; en 1 minuto avisa del ruido', () => {
    expect(practiceFor('doji', data())).toBeNull();
    expect(practiceFor('patrones', data())).toBeNull();
    expect(practiceFor('doji', shapeData('1m'))!.explain).toContain('salen a montones');
    expect(practiceFor('doji', shapeData('1d'))!.explain).not.toContain('salen a montones');
  });

  it('las de leer velas no suenan a señal', () => {
    const bad = /(alcista|bajista|compra|vende|seguro|confirma)/i;
    for (const id of ['cuerpo-mechas', 'doji', 'martillo-estrella', 'patrones']) {
      const p = practiceFor(id, shapeData())!;
      expect(p.question + p.explain + p.options.map((o) => o.label).join(' ')).not.toMatch(bad);
    }
  });

  it('cada pregunta tiene exactamente una respuesta correcta', () => {
    const full = shapeData();
    full.report.readings = [
      reading({ id: 'trend', lean: 'neutral' }),
      reading({ id: 'rsi', lean: 'up', zone: { at: 'low', num: 22, cuts: [30, 70] } }),
      reading({ id: 'volume', lean: 'up', zone: { at: 'high', num: 2.4, cuts: [0.7, 1.5] } }),
    ];
    for (const id of PRACTICE_LESSONS) expect(right(practiceFor(id, full))).toHaveLength(1);
  });
});
