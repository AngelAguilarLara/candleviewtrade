import { describe, expect, it } from 'vitest';
import { MIN_BARS, readSignals, signalsKey, summarize } from './signals';
import type { Candle } from './types';

/** Serie sintética a partir de cierres (velas de 1 h, mechas de ±0,3 %). */
function series(closes: number[], volume: (i: number) => number = () => 100): Candle[] {
  return closes.map((close, i) => {
    const open = i ? closes[i - 1] : close;
    return {
      time: 1_700_000_000 + i * 3600,
      open,
      high: Math.max(open, close) * 1.003,
      low: Math.min(open, close) * 0.997,
      close,
      volume: volume(i),
    };
  });
}

const ctx = { hasVolume: true, timeframe: '1h' as const };
const PROHIBIDAS = /\b(compra|compre|comprar|vende|venda|vender)\b|garantiz|seguro que|\d+ ?% de acierto/i;

/** Tendencia suave con ruido determinista. */
const up = Array.from({ length: 300 }, (_, i) => 100 + i * 0.4 + Math.sin(i * 1.7) * 0.8);
const down = up.map((v) => 300 - v);
const flat = Array.from({ length: 300 }, (_, i) => 100 + Math.sin(i * 0.9) * 2 + Math.sin(i * 0.23) * 1.5);

function all(r: NonNullable<ReturnType<typeof readSignals>>) {
  return [r.summary.title, r.summary.detail, ...r.notes, ...r.readings.flatMap((x) => [x.headline, x.why, x.caveat])].join('\n');
}

describe('readSignals', () => {
  it('tendencia al alza: se inclina hacia la subida y lo explica', () => {
    const r = readSignals(series(up), ctx)!;
    expect(r.readings.find((x) => x.id === 'trend')).toMatchObject({ lean: 'up', headline: 'El precio lleva un tiempo subiendo' });
    expect(r.summary.lean).toBe('up');
    expect(r.summary.slight).toBe(false);
    expect(r.summary.title).toBe('Las lecturas se inclinan hacia la subida');
    expect(r.asOf).toBe(1_700_000_000 + 299 * 3600);
  });

  it('tendencia a la baja: simétrica', () => {
    const r = readSignals(series(down), ctx)!;
    expect(r.readings.find((x) => x.id === 'trend')?.lean).toBe('down');
    expect(r.summary.lean).toBe('down');
  });

  it('lateral: tendencia neutral y, si se inclina, solo ligeramente', () => {
    const r = readSignals(series(flat), ctx)!;
    expect(r.readings.find((x) => x.id === 'trend')?.lean).toBe('neutral');
    if (r.summary.lean === 'up' || r.summary.lean === 'down') expect(r.summary.slight).toBe(true);
  });

  it('en subida fuerte el RSI alto avisa de que puede seguir y las bandas no apuntan a bajada', () => {
    const steep = Array.from({ length: 200 }, (_, i) => 100 * 1.01 ** i);
    const r = readSignals(series(steep), ctx)!;
    const rsi = r.readings.find((x) => x.id === 'rsi')!;
    expect(rsi.caveat).toMatch(/tendencias fuertes/);
    expect(r.readings.find((x) => x.id === 'bands')?.lean).not.toBe('down');
    expect(r.summary.lean).toBe('up');
  });

  it('caída brusca en mercado lateral: sobreventa → lectura del RSI hacia la subida', () => {
    const c = [...flat.slice(0, 280), ...Array.from({ length: 6 }, (_, i) => flat[279] - (i + 1) * 2.5)];
    const r = readSignals(series(c), ctx)!;
    const rsi = r.readings.find((x) => x.id === 'rsi')!;
    expect(rsi.lean).toBe('up');
    expect(rsi.headline).toMatch(/sobreventa/);
  });

  it('cruce reciente de medias: dice hace cuántas velas', () => {
    const c = [...Array.from({ length: 120 }, (_, i) => 200 - i * 0.5), ...Array.from({ length: 80 }, (_, i) => 140 + i * 0.9)];
    let found = false;
    for (let n = 125; n <= 200 && !found; n++) {
      const r = readSignals(series(c.slice(0, n)), ctx)!;
      const avg = r.readings.find((x) => x.id === 'average')!;
      if (/cruzado hacia arriba/.test(avg.headline)) {
        found = true;
        expect(avg.lean).toBe('up');
        expect(avg.headline).toMatch(/\((en la última vela|hace \d velas?)\)/);
      }
    }
    expect(found).toBe(true);
  });

  it('divisas sin volumen: no hay lectura de volumen ni se cuenta como no disponible', () => {
    const r = readSignals(series(up, () => 0), { hasVolume: false, timeframe: '1h' })!;
    expect(r.readings.some((x) => x.id === 'volume')).toBe(false);
    expect(r.unavailable.some((x) => x.id === 'volume')).toBe(false);
  });

  it('volumen a 0 en alguna de las últimas velas: sin lectura de volumen', () => {
    const r = readSignals(series(up, (i) => (i === 290 ? 0 : 100)), ctx)!;
    expect(r.readings.some((x) => x.id === 'volume')).toBe(false);
    expect(r.unavailable.some((x) => x.id === 'volume')).toBe(true);
  });

  it('volumen alto en una vela de subida: la lectura acompaña y el resumen lo menciona', () => {
    const r = readSignals(
      series(
        up.map((v, i) => (i === 299 ? v + 3 : v)),
        (i) => (i === 299 ? 400 : 100),
      ),
      ctx,
    )!;
    const vol = r.readings.find((x) => x.id === 'volume')!;
    expect(vol.lean).toBe('up');
    expect(vol.value).toBe('×4,0');
    expect(r.summary.detail).toMatch(/mucha actividad/);
  });

  it('pocas velas: lecturas no disponibles agrupadas y aviso de poca historia', () => {
    const r = readSignals(series(up.slice(0, 40)), ctx)!;
    expect(r.unavailable.map((x) => x.id).sort()).toEqual(['average', 'momentum', 'trend']);
    expect(r.readings.map((x) => x.id).sort()).toEqual(['bands', 'rsi', 'volume']);
    expect(r.summary.lean).toBe('none');
    expect(r.summary.detail).toMatch(new RegExp(`${MIN_BARS.trend} velas`));
    expect(r.notes.join(' ')).toMatch(/poca historia \(40 velas\)/);
  });

  it('1 minuto: avisa del ruido', () => {
    const r = readSignals(series(up), { hasVolume: true, timeframe: '1m' })!;
    expect(r.notes[0]).toMatch(/1 minuto/);
  });

  it('sin velas: null', () => {
    expect(readSignals([], ctx)).toBeNull();
  });

  it('nunca usa palabras de recomendación en ningún escenario', () => {
    const scenarios = [up, down, flat, up.slice(0, 40), Array.from({ length: 200 }, (_, i) => 100 * 1.01 ** i)];
    for (const s of scenarios) {
      for (const tf of ['1m', '1h', '1w'] as const) {
        const r = readSignals(series(s), { hasVolume: true, timeframe: tf })!;
        expect(all(r)).not.toMatch(PROHIBIDAS);
      }
    }
  });

  it('con más de 1000 velas usa solo las 1000 últimas', () => {
    const long = Array.from({ length: 1500 }, (_, i) => 100 + Math.sin(i / 10) * 5);
    expect(readSignals(series(long), ctx)!.bars).toBe(1000);
  });

  it('precio totalmente plano: no revienta', () => {
    const r = readSignals(series(Array.from({ length: 200 }, () => 100)), ctx)!;
    expect(r.summary.lean).toBe('none');
    expect(all(r)).not.toMatch(/NaN|Infinity|undefined/);
  });
});

describe('summarize (tabla de decisión)', () => {
  const base = { rsiVote: 0, bandsVote: 0, trend: null as 'up' | 'down' | 'flat' | null, squeeze: false, volumeLean: null };
  it('3 de 4 de inercia con la tendencia a favor → dirección clara', () => {
    expect(summarize({ ...base, trend: 'up', inertia: [1, 1, 1, -1] })).toMatchObject({ lean: 'up', slight: false });
    expect(summarize({ ...base, trend: 'down', inertia: [-1, -1, -1, 0] })).toMatchObject({ lean: 'down', slight: false });
  });
  it('tendencia en contra o desconocida → solo "ligeramente"', () => {
    expect(summarize({ ...base, trend: 'up', inertia: [-1, -1, -1, 1] })).toMatchObject({ lean: 'down', slight: true });
    expect(summarize({ ...base, trend: null, inertia: [1, 1, 1, 1] })).toMatchObject({ lean: 'up', slight: true });
    expect(summarize({ ...base, trend: 'flat', inertia: [1, 1, 1, 1] }).title).toContain('ligeramente');
  });
  it('2 de 4 → sin inercia; el extremo solo da una inclinación ligera', () => {
    expect(summarize({ ...base, inertia: [1, 1, -1, -1] })).toMatchObject({ lean: 'none' });
    expect(summarize({ ...base, inertia: [1, 1, -1, -1], rsiVote: 1 })).toMatchObject({ lean: 'up', slight: true });
  });
  it('inercia y extremo opuestos → mezcladas', () => {
    expect(summarize({ ...base, inertia: [1, 1, 1, 1], rsiVote: -1 })).toMatchObject({ lean: 'mixed' });
  });
  it('con tendencia, el extremo no cuenta', () => {
    expect(summarize({ ...base, trend: 'up', inertia: [1, 1, 1, 1], rsiVote: -1, bandsVote: -1 })).toMatchObject({ lean: 'up' });
  });
  it('RSI y bandas contradictorios → el extremo no cuenta', () => {
    expect(summarize({ ...base, inertia: [0, 0, 1, -1], rsiVote: 1, bandsVote: -1 })).toMatchObject({ lean: 'none' });
  });
  it('mercado muy tranquilo → sin señal clara aunque haya inercia', () => {
    expect(summarize({ ...base, squeeze: true, inertia: [1, 1, 1, 1] })).toMatchObject({ lean: 'none' });
  });
});

describe('signalsKey', () => {
  it('cambia si cambia la última vela cerrada (p. ej. el sondeo de bolsa corrige su cierre)', () => {
    const a = series(up.slice(0, 50));
    const b = a.slice();
    b[49] = { ...b[49], close: b[49].close + 1 };
    expect(signalsKey(a)).not.toBe(signalsKey(b));
    expect(signalsKey(a)).toBe(signalsKey(a.slice()));
  });
});

describe('series planas y límites (revisión de la PR6)', () => {
  /** Velas sin ningún movimiento (moneda estable, valor suspendido). */
  const plana = (price: number, n = 300): Candle[] =>
    Array.from({ length: n }, (_, i) => ({ time: 1_700_000_000 + i * 3600, open: price, high: price, low: price, close: price, volume: 100 }));

  for (const price of [0.00001234, 0.1, 1.0857, 187.33]) {
    it(`precio fijo ${price}: nada sube ni baja`, () => {
      const r = readSignals(plana(price), ctx)!;
      const leans = r.readings.filter((x) => x.id !== 'volume').map((x) => `${x.id}:${x.lean}`);
      expect(leans.every((l) => l.endsWith(':neutral')), leans.join(' ')).toBe(true);
      expect(r.readings.find((x) => x.id === 'bands')!.headline).toBe('El precio no se ha movido');
      expect(r.readings.find((x) => x.id === 'trend')).toBeDefined(); // de lado, no "faltan velas"
      expect(r.unavailable.filter((u) => u.reason === 'bars')).toEqual([]);
      expect(r.summary.lean).toBe('none');
    });
  }

  it('con 60 velas aún no hay resumen de dirección (la tendencia necesita 61)', () => {
    const r = readSignals(series(up.slice(0, 60)), ctx)!;
    expect(r.summary.title).toBe('Aún no hay suficientes velas');
    expect(r.unavailable.map((u) => u.id)).toContain('trend');
    const r61 = readSignals(series(up.slice(0, 61)), ctx)!;
    expect(r61.readings.map((x) => x.id)).toContain('trend');
  });

  it('volumen a cero en alguna vela reciente → motivo "sin actividad", no "faltan velas"', () => {
    const r = readSignals(series(up, (i) => (i === 295 ? 0 : 100)), ctx)!;
    expect(r.unavailable).toContainEqual(expect.objectContaining({ id: 'volume', reason: 'novolume' }));
  });
});

describe('volumen relativo con velas de distinta duración (bolsa)', () => {
  it('una vela de media duración con la mitad de volumen es actividad normal, no "poca"', () => {
    // 1 h normales con volumen 100; la última dura 30 min y tiene 50.
    const cs = series(up, (i) => (i === up.length - 1 ? 50 : 100));
    const last = cs[cs.length - 1].time;
    const durationOf = (t: number) => (t === last ? 1800 : 3600);
    const sin = readSignals(cs, ctx)!.readings.find((r) => r.id === 'volume')!;
    const con = readSignals(cs, { ...ctx, durationOf })!.readings.find((r) => r.id === 'volume')!;
    expect(sin.headline).toBe('Poca actividad en la última vela');
    expect(con.headline).toBe('Actividad normal en la última vela');
  });
});
