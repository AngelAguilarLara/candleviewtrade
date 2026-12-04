import { describe, expect, it } from 'vitest';
import { marketStatus } from '../../core/marketHours';
import type { Candle } from '../../core/types';
import { applyTd, applyTrade, emptyLive, type LiveState, type TradeCtx } from './liveMerge';

const s = (iso: string) => Date.parse(iso) / 1000;
const H = 3600;
const c = (time: number, close = 100, extra: Partial<Candle> = {}): Candle => ({ time, open: 100, high: 101, low: 99, close, volume: 1000, ...extra });

// Miércoles 2 dic 2026 (invierno: NY = UTC−5). Vela de 1h de las 10:30 NY = 15:30 UTC.
const C1030 = s('2026-12-02T15:30:00Z');
const ctx = (nowIso: string, extra: Partial<TradeCtx> = {}): TradeCtx => ({
  kind: 'us',
  intervalSec: H,
  nowSec: s(nowIso),
  isOpenAt: (t) => marketStatus('us', t * 1000).open,
  ...extra,
});
const base = (candle: Candle | null = c(C1030)): LiveState => ({ ...emptyLive(), candle });
const trade = (iso: string, p: number) => ({ p, t: s(iso) * 1000 });

describe('applyTrade', () => {
  it('mueve máximo, mínimo y cierre de la vela en curso, pero no el volumen', () => {
    const r = applyTrade(base(), trade('2026-12-02T15:45:00Z', 101.5), ctx('2026-12-02T15:45:01Z'));
    expect(r.emit).toEqual({ ...c(C1030), high: 101.5, close: 101.5 });
    expect(r.state.traded).toBe(true);
  });

  it('abre la vela siguiente al pasar la hora (anclada a la sesión)', () => {
    const r = applyTrade(base(), trade('2026-12-02T16:30:05Z', 100.2), ctx('2026-12-02T16:30:06Z'));
    expect(r.emit).toEqual({ time: s('2026-12-02T16:30:00Z'), open: 100.2, high: 100.2, low: 100.2, close: 100.2, volume: 0 });
  });

  it('descarta: pre-market, futuro, vela cerrada (print tardío), sin base', () => {
    expect(applyTrade(base(), trade('2026-12-02T13:00:00Z', 100), ctx('2026-12-02T15:45:00Z')).emit).toBeNull(); // 8:00 NY
    expect(applyTrade(base(), trade('2026-12-02T15:46:00Z', 100), ctx('2026-12-02T15:45:00Z')).emit).toBeNull(); // +60 s
    const prev = base(c(s('2026-12-02T14:30:00Z')));
    expect(applyTrade(prev, trade('2026-12-02T15:29:59Z', 100), ctx('2026-12-02T15:31:00Z')).emit).toBeNull(); // cerrada hace 61 s
    expect(applyTrade(base(null), trade('2026-12-02T15:45:00Z', 100), ctx('2026-12-02T15:45:01Z')).emit).toBeNull();
  });

  it('diaria: las operaciones de post-market no entran en la vela del día', () => {
    const day = base(c(s('2026-12-02T00:00:00Z')));
    const k = { ...ctx('2026-12-02T22:30:00Z'), intervalSec: 86400 };
    expect(applyTrade(day, trade('2026-12-02T22:29:00Z', 120), k).emit).toBeNull(); // 17:29 NY
    const k2 = { ...ctx('2026-12-02T18:00:00Z'), intervalSec: 86400 };
    expect(applyTrade(day, trade('2026-12-02T18:00:00Z', 100.5), k2).emit?.close).toBe(100.5);
  });

  it('descarta precios raros (> 1 % de la mediana) y, al principio, fuera del rango del día', () => {
    let st = base();
    const k = ctx('2026-12-02T15:50:00Z', { dayRange: { low: 99, high: 101 } });
    expect(applyTrade(st, trade('2026-12-02T15:40:00Z', 110), k).emit).toBeNull(); // fuera de 99–101 ±2 %
    for (const p of [100, 100.1, 99.9, 100.2, 100]) st = applyTrade(st, trade('2026-12-02T15:40:00Z', p), k).state;
    expect(applyTrade(st, trade('2026-12-02T15:41:00Z', 101.5), k).emit).toBeNull(); // +1,5 %
    expect(applyTrade(st, trade('2026-12-02T15:41:00Z', 100.6), k).emit?.close).toBe(100.6);
  });
});

describe('applyTd', () => {
  it('en la vela en curso combina: máx./mín. de ambos y el cierre de las operaciones', () => {
    const live: LiveState = { ...base(c(C1030, 100.8, { high: 102 })), traded: true };
    const td = c(C1030, 100.3, { high: 101.2, low: 98.5, volume: 5000 });
    const r = applyTd(live, [td], { kind: 'us', intervalSec: H, nowSec: s('2026-12-02T15:50:00Z') });
    expect(r.emit).toEqual([{ ...td, high: 102, low: 98.5, close: 100.8 }]);
    expect(r.emit[0].volume).toBe(5000); // el volumen siempre el oficial
  });

  it('en una vela cerrada manda Twelve Data, y corrige la anterior sin mover la en curso', () => {
    const next = s('2026-12-02T16:30:00Z');
    const live: LiveState = { ...base(c(next, 100.4)), traded: true };
    const tdPrev = c(C1030, 100.1, { volume: 9000 });
    const r = applyTd(live, [tdPrev], { kind: 'us', intervalSec: H, nowSec: s('2026-12-02T16:35:00Z') });
    expect(r.emit).toEqual([tdPrev]);
    expect(r.state.candle?.time).toBe(next);
    expect(r.state.traded).toBe(true);
  });

  it('si Twelve Data trae una vela posterior, pasa a ser la base y se olvidan las operaciones', () => {
    const r = applyTd(base(), [c(C1030), c(s('2026-12-02T16:30:00Z'), 101)], { kind: 'us', intervalSec: H, nowSec: s('2026-12-02T16:40:00Z') });
    expect(r.state.candle?.time).toBe(s('2026-12-02T16:30:00Z'));
    expect(r.state.traded).toBe(false);
  });
});

describe('revisión: huecos y vela anterior', () => {
  it('no abre una vela al otro lado del cierre (la noche no tiene velas: las trae Twelve Data)', () => {
    // Base: última vela del martes (15:30 NY); operación el miércoles a las 10:10 NY → se descarta.
    const r = applyTrade(base(c(s('2026-12-01T20:30:00Z'))), trade('2026-12-02T15:10:00Z', 100), ctx('2026-12-02T15:10:01Z'));
    expect(r.emit).toBeNull();
  });

  it('si faltan pocas velas (Twelve Data va por detrás) las rellena provisionales al cierre anterior', () => {
    // Base: vela de las 9:30 NY; operación a las 13:10 NY (vela de 12:30) → faltan 10:30 y 11:30.
    const r = applyTrade(base(c(s('2026-12-02T14:30:00Z'), 100.2)), trade('2026-12-02T18:10:00Z', 100.4), ctx('2026-12-02T18:10:01Z'));
    expect(r.filled.map((x) => x.time)).toEqual([s('2026-12-02T15:30:00Z'), s('2026-12-02T16:30:00Z')]);
    expect(r.filled[0]).toMatchObject({ open: 100.2, high: 100.2, low: 100.2, close: 100.2, volume: 0 });
    expect(r.emit).toMatchObject({ time: s('2026-12-02T16:30:00Z') + H, open: 100.4 });
  });

  it('más de 5 velas que faltan: no rellena', () => {
    const M = 60;
    const k = (iso: string) => ({ ...ctx(iso), intervalSec: M });
    const r = applyTrade(base(c(s('2026-12-02T15:00:00Z'))), trade('2026-12-02T15:07:10Z', 100), k('2026-12-02T15:07:11Z'));
    expect(r.emit).toBeNull();
  });

  it('Twelve Data corrige la vela anterior dentro del margen: conserva sus operaciones', () => {
    // Operaciones en la de 10:30 NY; a las 11:30:05 se abre la de 11:30 (la anterior aún en margen de 15 s).
    let st = base();
    st = applyTrade(st, trade('2026-12-02T16:29:50Z', 103), ctx('2026-12-02T16:29:51Z')).state;
    st = applyTrade(st, trade('2026-12-02T16:30:05Z', 102.9), ctx('2026-12-02T16:30:06Z')).state;
    expect(st.prev?.time).toBe(C1030);
    const td = c(C1030, 100.5, { high: 101 });
    const r = applyTd(st, [td], { kind: 'us', intervalSec: H, nowSec: s('2026-12-02T16:30:10Z') });
    expect(r.emit[0]).toMatchObject({ close: 103, high: 103 });
    expect(r.state.candle?.time).toBe(s('2026-12-02T16:30:00Z'));
  });
});

describe('divisas (OANDA por Finnhub)', () => {
  // Viernes 4 dic 2026: velas de 1 h en múltiplos exactos de la hora UTC; cierre semanal a las 22:00 UTC.
  const fxCtx = (nowIso: string): TradeCtx => ({
    kind: 'fx',
    intervalSec: H,
    nowSec: s(nowIso),
    isOpenAt: (t) => marketStatus('fx', t * 1000).open,
  });
  const fx = (time: number, close = 1.0828): Candle => ({ time, open: 1.082, high: 1.083, low: 1.0815, close, volume: 0 });
  const T19 = s('2026-12-04T19:00:00Z');

  it('mueve la vela en curso (alineada a la hora UTC, no a la apertura de NY)', () => {
    const r = applyTrade({ ...emptyLive(), candle: fx(T19) }, trade('2026-12-04T19:40:00Z', 1.08286), fxCtx('2026-12-04T19:40:01Z'));
    expect(r.emit).toMatchObject({ time: T19, close: 1.08286, high: 1.083, volume: 0 });
  });

  it('abre la hora siguiente', () => {
    const r = applyTrade({ ...emptyLive(), candle: fx(T19) }, trade('2026-12-04T20:00:02Z', 1.0829), fxCtx('2026-12-04T20:00:03Z'));
    expect(r.emit).toMatchObject({ time: s('2026-12-04T20:00:00Z'), open: 1.0829, close: 1.0829 });
  });

  it('descarta precios con el mercado de divisas cerrado (viernes después de las 22:00 UTC)', () => {
    const T21 = s('2026-12-04T21:00:00Z');
    const r = applyTrade({ ...emptyLive(), candle: fx(T21) }, trade('2026-12-04T22:05:00Z', 1.0829), fxCtx('2026-12-04T22:05:01Z'));
    expect(r.emit).toBeNull();
  });

  it('applyTd combina igual: cierre de las operaciones en la vela en curso', () => {
    const live: LiveState = { ...emptyLive(), candle: { ...fx(T19, 1.08291), high: 1.0835 }, traded: true };
    const r = applyTd(live, [fx(T19, 1.0827)], { kind: 'fx', intervalSec: H, nowSec: s('2026-12-04T19:50:00Z') });
    expect(r.emit[0]).toMatchObject({ close: 1.08291, high: 1.0835, low: 1.0815 });
  });
});

describe('salto real de más del 1 % (crítica de la PR5c)', () => {
  const warm = (): LiveState => ({ ...base(), recent: [100, 100.1, 99.9, 100, 100.05] });

  it('un precio raro suelto se descarta', () => {
    const r = applyTrade(warm(), trade('2026-12-02T15:40:00Z', 103), ctx('2026-12-02T15:40:01Z'));
    expect(r.emit).toBeNull();
    expect(r.state.rejected).toHaveLength(1);
  });

  it('5 precios parecidos durante 3 s o más se aceptan como nuevo nivel', () => {
    let st = warm();
    const ps = [103, 103.05, 102.98, 103.02, 103.01];
    let last = null as ReturnType<typeof applyTrade> | null;
    ps.forEach((p, i) => {
      last = applyTrade(st, trade(`2026-12-02T15:40:0${i}Z`, p), ctx(`2026-12-02T15:40:0${i}Z`));
      st = last.state;
    });
    expect(last!.emit?.close).toBe(103.01);
    expect(st.rejected).toEqual([]);
    // Y el siguiente cercano ya entra sin esperar.
    expect(applyTrade(st, trade('2026-12-02T15:40:06Z', 103.1), ctx('2026-12-02T15:40:06Z')).emit?.close).toBe(103.1);
  });

  it('5 rechazos en menos de 3 s no bastan', () => {
    let st = warm();
    let r = null as ReturnType<typeof applyTrade> | null;
    for (let i = 0; i < 5; i++) {
      r = applyTrade(st, { p: 103, t: s('2026-12-02T15:40:00Z') * 1000 + i * 100 }, ctx('2026-12-02T15:40:01Z'));
      st = r.state;
    }
    expect(r!.emit).toBeNull();
  });

  it('rechazos dispersos (ruido) no cuentan como salto', () => {
    let st = warm();
    let r = null as ReturnType<typeof applyTrade> | null;
    [103, 97, 103, 97, 103].forEach((p, i) => {
      r = applyTrade(st, trade(`2026-12-02T15:40:0${i}Z`, p), ctx(`2026-12-02T15:40:0${i}Z`));
      st = r.state;
    });
    expect(r!.emit).toBeNull();
  });

  it('un cierre de Twelve Data lejos de la mediana la reinicia', () => {
    const r = applyTd(warm(), [c(C1030, 105)], { kind: 'us', intervalSec: H, nowSec: s('2026-12-02T15:50:00Z') });
    expect(r.state.recent).toEqual([105]);
    expect(applyTrade(r.state, trade('2026-12-02T15:51:00Z', 105.2), ctx('2026-12-02T15:51:01Z')).emit?.close).toBe(105.2);
  });
});

describe('revisión PR5c: racha de rechazos', () => {
  const warm = (): LiveState => ({ ...base(), recent: [100, 100.1, 99.9, 100, 100.05] });
  const t0 = s('2026-12-02T15:40:00Z') * 1000;

  it('con mucho volumen (una operación cada 200 ms) el salto real se acepta a los 3 s', () => {
    let st = warm();
    let accepted: number | null = null;
    for (let i = 0; i < 25 && accepted === null; i++) {
      const r = applyTrade(st, { p: 103 + (i % 2) * 0.01, t: t0 + i * 200 }, ctx('2026-12-02T15:40:06Z'));
      st = r.state;
      if (r.emit) accepted = i * 200;
    }
    expect(accepted).not.toBeNull();
    expect(accepted!).toBeGreaterThanOrEqual(3000);
  });

  it('un hueco de más de 60 s entre rechazos empieza otra racha', () => {
    let st = warm();
    for (let i = 0; i < 4; i++) st = applyTrade(st, { p: 103, t: t0 + i * 1000 }, ctx('2026-12-02T15:42:00Z')).state;
    const r = applyTrade(st, { p: 103, t: t0 + 90_000 }, ctx('2026-12-02T15:42:00Z'));
    expect(r.emit).toBeNull();
    expect(r.state.rejected).toHaveLength(1);
    expect(r.state.rejectedSince).toBe(t0 + 90_000);
  });
});
