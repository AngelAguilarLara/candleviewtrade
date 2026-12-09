import { beforeEach, describe, expect, it } from 'vitest';
import { readSaved as merge, useDrawings } from './drawingsStore';

describe('dibujos guardados', () => {
  beforeEach(() => useDrawings.setState({ lines: {}, trends: {} }));

  it('lo guardado en v1 (solo horizontales) se lee igual y sin inclinadas', () => {
    const s = merge({ lines: { 'BINANCE:BTCUSDT': [{ id: 'x', price: 100, createdAt: 1 }] }, hinted: true });
    expect(s.lines['BINANCE:BTCUSDT']).toHaveLength(1);
    expect(s.trends).toEqual({});
    expect(s.hinted).toBe(true);
    expect(s.trendHinted).toBe(false);
  });

  it('inclinadas rotas se descartan y respetan el tope compartido', () => {
    const h = Array.from({ length: 9 }, (_, i) => ({ id: `h${i}`, price: 100 + i }));
    const tr = [
      { id: 't1', a: { t: 1, price: 10 }, b: { t: 2, price: 11 } },
      { id: 't2', a: { t: 1, price: 10 }, b: { t: 3, price: 11 } },
      { id: 'mal', a: { t: 1, price: 10 }, b: { t: 1, price: 11 } },
    ];
    const s = merge({ lines: { M: h }, trends: { M: tr, N: 'roto' } });
    expect(s.trends.M.map((l) => l.id)).toEqual(['t1']);
    expect(s.trends.N).toBeUndefined();
  });

  it('poner y mover: misma vela no vale; si un extremo cruza al otro, se intercambian', () => {
    const st = useDrawings.getState();
    expect(st.addTrend('M', { t: 5, price: 1 }, { t: 5, price: 2 })).toEqual({ same: true });
    const r = st.addTrend('M', { t: 9, price: 2 }, { t: 5, price: 1 });
    if (!('id' in r)) throw new Error('no se añadió');
    expect(useDrawings.getState().trends.M[0].a).toEqual({ t: 5, price: 1 });
    expect(useDrawings.getState().moveTrendPoint('M', r.id, 'a', { t: 9, price: 3 })).toBe('same');
    expect(useDrawings.getState().moveTrendPoint('M', r.id, 'a', { t: 12, price: 3 })).toBe('ok');
    const l = useDrawings.getState().trends.M[0];
    expect([l.a.t, l.b.t]).toEqual([9, 12]);
  });

  it('el tope de 10 por mercado cuenta las dos clases', () => {
    for (let i = 0; i < 9; i++) useDrawings.getState().add('M', 100 + i);
    expect('id' in useDrawings.getState().addTrend('M', { t: 1, price: 1 }, { t: 2, price: 2 })).toBe(true);
    expect(useDrawings.getState().add('M', 50)).toEqual({ full: 'market' });
  });

  it('deshacer no pasa del tope compartido', () => {
    const r = useDrawings.getState().addTrend('M', { t: 1, price: 1 }, { t: 2, price: 2 });
    const gone = useDrawings.getState().trends.M;
    if (!('id' in r)) throw new Error('no se añadió');
    useDrawings.getState().removeTrend('M', r.id);
    for (let i = 0; i < 10; i++) useDrawings.getState().add('M', 100 + i);
    useDrawings.getState().restoreTrends('M', gone);
    expect(useDrawings.getState().trends.M).toBeUndefined();
  });
});
