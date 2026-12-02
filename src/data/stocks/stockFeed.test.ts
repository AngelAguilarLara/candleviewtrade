// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Candle } from '../../core/types';
import type { CachedSeries } from '../cache/db';
import { IDLE_PAUSE_MS, noteInteraction, StockFeed, type StockFeedDeps, type StockFeedHandlers } from './stockFeed';
import { TdError, type TdSeries } from './twelveData';

const c = (t: number, close = 1): Candle => ({ time: t, open: 1, high: 2, low: 0.5, close, volume: 10 });
const series = (candles: Candle[]): TdSeries => ({ candles, precision: 2, hasVolume: true, currency: 'USD', exchange: 'NASDAQ', type: 'Common Stock' });
const cached = (candles: Candle[], savedAt: number, extra: Partial<CachedSeries> = {}): CachedSeries => ({
  key: 'k',
  v: 1,
  hostId: 'twelvedata',
  meta: null,
  candles,
  savedAt,
  lastAccess: savedAt,
  ...extra,
});
const H = 3600;
const sec = (ms: number) => Math.floor(ms / 1000);

// Miércoles 2 dic 2026 15:00 UTC = 10:00 NY (bolsa abierta). Sábado 5 dic: cerrada (último cierre: vie 4 dic 21:00 UTC).
const OPEN = Date.UTC(2026, 11, 2, 15, 0);
const SATURDAY = Date.UTC(2026, 11, 5, 12, 0);
const FRI_CLOSE = Date.UTC(2026, 11, 4, 21, 0);
// Velas de 1 h de bolsa: 9:30 NY = 14:30 UTC.
const C1430 = sec(Date.UTC(2026, 11, 2, 14, 30));

function setup(now: number, deps: Partial<StockFeedDeps>) {
  vi.useFakeTimers({ now });
  noteInteraction(now);
  const calls: string[] = [];
  const h: StockFeedHandlers = {
    onHistory: (cs, i) => calls.push(`history:${cs.length}:${i.stale ? 'stale' : 'fresh'}`),
    onCandles: (cs) => calls.push(`candles:${cs.length}`),
    onStatus: (s) => calls.push(`status:${s}`),
    onError: (m) => calls.push(`error:${m}`),
    onTicker: (t) => calls.push(`ticker:${t.last}`),
    onFresh: () => calls.push('fresh'),
  };
  const full: Partial<StockFeedDeps> = {
    readCache: async () => null,
    fetchQuote: async () => ({ last: 5, open: 4, high: 6, low: 3 }),
    quota: { pollIntervalMs: () => 60_000 },
    isVisible: () => true,
    now: () => Date.now(),
    ...deps,
  };
  const feed = new StockFeed('us', 'AAPL', '1h', 'clave', h, full);
  return { feed, calls };
}

afterEach(() => vi.useRealTimers());

describe('StockFeed', () => {
  it('bolsa cerrada con caché que ya incluye el cierre: 0 consultas y el resumen guardado', async () => {
    const fetchSeries = vi.fn();
    const fetchQuote = vi.fn();
    const lastCandle = sec(FRI_CLOSE) - 30 * 60; // vela 15:30–16:00 NY del viernes
    const { feed, calls } = setup(SATURDAY, {
      readCache: async () => cached([c(lastCandle - H), c(lastCandle)], FRI_CLOSE + 60_000, { ticker: { last: 9, open: 8, high: 10, low: 7 } }),
      fetchSeries,
      fetchQuote,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchSeries).not.toHaveBeenCalled();
    expect(fetchQuote).not.toHaveBeenCalled();
    expect(calls).toContain('history:2:fresh');
    expect(calls).toContain('ticker:9');
    expect(calls.at(-1)).toBe('status:closed');
    feed.stop();
  });

  it('cerrada pero la caché se guardó después con datos de antes del cierre: se pone al día', async () => {
    const fetchSeries = vi.fn(async () => series([c(sec(FRI_CLOSE) - 30 * 60)]));
    const old = sec(FRI_CLOSE) - 5 * H; // consultado a media sesión…
    const { feed } = setup(SATURDAY, { readCache: async () => cached([c(old)], FRI_CLOSE + 3600_000), fetchSeries }); // …guardado tras el cierre
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchSeries).toHaveBeenCalledTimes(1);
    expect((fetchSeries.mock.calls[0] as unknown[])[4]).toMatchObject({ startDate: old });
    feed.stop();
  });

  it('abierta sin caché: carga completa + resumen, "retrasado" (nunca "en vivo") y consulta la vela cada intervalo', async () => {
    const fetchSeries = vi.fn(async (_k: string, _s: string, _kind: unknown, _tf: unknown, o: { outputsize: number }) =>
      o.outputsize === 2 ? series([c(C1430, 6), c(C1430 + H, 7)]) : series([c(C1430 - 2 * H), c(C1430 - H), c(C1430)]),
    );
    const { feed, calls } = setup(OPEN, { fetchSeries });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchSeries.mock.calls[0][4]).toMatchObject({ outputsize: 1500 });
    expect(calls).toContain('history:3:fresh');
    expect(calls).toContain('ticker:5');
    expect(calls).toContain('status:delayed');
    expect(calls).not.toContain('status:live');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchSeries.mock.calls[1][4]).toMatchObject({ outputsize: 2 });
    expect(calls).toContain('candles:2');
    expect(calls).toContain('ticker:7');
    feed.stop();
  });

  it('con caché y mercado abierto: pide solo desde la última vela guardada', async () => {
    const fetchSeries = vi.fn(async () => series([c(C1430 - H, 2), c(C1430)]));
    const { feed, calls } = setup(OPEN, { readCache: async () => cached([c(C1430 - 2 * H), c(C1430 - H)], OPEN - 3600_000), fetchSeries });
    await vi.advanceTimersByTimeAsync(0);
    expect((fetchSeries.mock.calls[0] as unknown[])[4]).toMatchObject({ startDate: C1430 - H });
    expect(calls).toContain('history:2:stale');
    expect(calls).toContain('candles:2');
    feed.stop();
  });

  it('tras un hueco (pestaña oculta mucho rato) carga desde la última vela en vez de pedir solo 2', async () => {
    let visible = true;
    const fetchSeries = vi.fn(async () => series([c(C1430)]));
    const { feed } = setup(OPEN, { fetchSeries, isVisible: () => visible });
    await vi.advanceTimersByTimeAsync(0);
    visible = false;
    await vi.advanceTimersByTimeAsync(3 * 3600_000); // 3 h oculta: los sondeos no consultan
    expect(fetchSeries).toHaveBeenCalledTimes(1);
    visible = true;
    noteInteraction(Date.now());
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchSeries).toHaveBeenCalledTimes(2);
    expect((fetchSeries.mock.calls[1] as unknown[])[4]).toMatchObject({ outputsize: 1500, startDate: C1430 });
    feed.stop();
  });

  it('sin tocar la app 10 min: pausa; al tocar, sigue', async () => {
    const fetchSeries = vi.fn(async () => series([c(C1430)]));
    const { feed, calls } = setup(OPEN, { fetchSeries, quota: { pollIntervalMs: () => IDLE_PAUSE_MS + 1000 } });
    await vi.advanceTimersByTimeAsync(IDLE_PAUSE_MS + 1000);
    expect(calls.at(-1)).toBe('status:paused');
    const n = fetchSeries.mock.calls.length;
    window.dispatchEvent(new Event('pointerdown'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchSeries.mock.calls.length).toBe(n + 1);
    expect(calls.at(-1)).toBe('status:delayed');
    feed.stop();
  });

  it('pocas consultas de sobra: no sondea, y volver a la pestaña no gasta', async () => {
    const fetchSeries = vi.fn(async () => series([c(C1430)]));
    const { feed, calls } = setup(OPEN, { fetchSeries, quota: { pollIntervalMs: () => null } });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.at(-1)).toBe('status:paused');
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchSeries).toHaveBeenCalledTimes(1);
    feed.stop();
  });

  it('límite del minuto: espera y reintenta la CARGA (aunque haya caché); límite del día: error en llano y se reanuda a medianoche', async () => {
    let n = 0;
    const fetchSeries = vi.fn(async () => {
      if (n++ === 0) throw new TdError('minute', 'x', 5000);
      return series([c(C1430)]);
    });
    const a = setup(OPEN, { readCache: async () => cached([c(C1430 - H)], OPEN - 3600_000), fetchSeries });
    await vi.advanceTimersByTimeAsync(0);
    expect(a.calls.some((x) => x.startsWith('error'))).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect((fetchSeries.mock.calls[1] as unknown[])[4]).toMatchObject({ outputsize: 1500 });
    expect(a.calls).toContain('fresh');
    a.feed.stop();

    let day = true;
    const fs2 = vi.fn(async () => {
      if (day) throw new TdError('day', 'x', 10_000);
      return series([c(C1430)]);
    });
    const b = setup(OPEN, { fetchSeries: fs2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(b.calls.some((x) => x.startsWith('error:Se han acabado las consultas gratuitas de hoy'))).toBe(true);
    expect(b.calls).toContain('status:paused');
    day = false;
    await vi.advanceTimersByTimeAsync(15_000);
    expect(b.calls).toContain('fresh');
    b.feed.stop();
  });

  it('parar a mitad del resumen no avisa de "al día" (no pisa el estado del mercado nuevo)', async () => {
    let resolveQuote: (v: null) => void = () => {};
    const { feed, calls } = setup(OPEN, {
      fetchSeries: async () => series([c(C1430)]),
      fetchQuote: () => new Promise((r) => (resolveQuote = r)),
    });
    await vi.advanceTimersByTimeAsync(0);
    feed.stop();
    resolveQuote(null);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).not.toContain('fresh');
  });
});

describe('StockFeed con precio al segundo (Finnhub simulado)', () => {
  /** "Finnhub" falso: guarda la función de cada símbolo suscrito. */
  function fakeLive() {
    const subs = new Map<string, (t: { s: string; p: number; t: number; v: number }) => void>();
    const unsub = vi.fn();
    return {
      subs,
      unsub,
      live: {
        subscribe: (sym: string, cb: (t: { s: string; p: number; t: number; v: number }) => void) => {
          subs.set(sym, cb);
          return () => {
            subs.delete(sym);
            unsub(sym);
          };
        },
      },
    };
  }

  it('con la bolsa abierta se suscribe; cada operación mueve la vela y pasa a "En vivo"; 60 s de silencio → "Actualizado"', async () => {
    const f = fakeLive();
    const fetchSeries = vi.fn(async () => series([c(C1430, 5)]));
    const { calls, feed } = setup(OPEN, { fetchSeries, live: f.live });
    await vi.advanceTimersByTimeAsync(0);
    expect(f.subs.has('AAPL')).toBe(true);
    expect(calls).toContain('status:delayed');
    calls.length = 0;
    f.subs.get('AAPL')!({ s: 'AAPL', p: 5.02, t: OPEN + 1000, v: 3 });
    expect(calls).toContain('candles:1');
    expect(calls).toContain('status:live');
    await vi.advanceTimersByTimeAsync(61_000);
    expect(calls.at(-1)).toBe('status:delayed');
    feed.stop();
    expect(f.unsub).toHaveBeenCalledWith('AAPL');
  });

  it('con "En vivo", Twelve Data se consulta como mucho cada 5 min y pide varias velas', async () => {
    const f = fakeLive();
    const fetchSeries = vi.fn(async () => series([c(C1430, 5)]));
    setup(OPEN, { fetchSeries, live: f.live });
    await vi.advanceTimersByTimeAsync(0);
    // Operaciones cada 10 s durante 6 min.
    for (let i = 1; i <= 36; i++) {
      f.subs.get('AAPL')!({ s: 'AAPL', p: 5 + i * 0.001, t: Date.now(), v: 1 });
      await vi.advanceTimersByTimeAsync(10_000);
    }
    const polls = fetchSeries.mock.calls.slice(1); // la primera es la carga
    expect(polls.length).toBeLessThanOrEqual(2);
    const last = polls.at(-1) as unknown as [string, string, string, string, { outputsize: number }] | undefined;
    if (last) expect(last[4].outputsize).toBeGreaterThan(2);
  });

  it('sin clave de Finnhub no se suscribe a nada (como siempre)', async () => {
    const fetchSeries = vi.fn(async () => series([c(C1430, 5)]));
    const { calls } = setup(OPEN, { fetchSeries, live: null });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toContain('status:delayed');
    expect(calls).not.toContain('status:live');
  });
});
