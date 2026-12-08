// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Candle } from '../../core/types';
import type { CachedSeries } from '../cache/db';
import { IDLE_PAUSE_MS, noteInteraction, StockFeed, type StockFeedDeps, type StockFeedHandlers } from './stockFeed';
import { TdError, type TdSeries } from './twelveData';
import { OLDER_PAGE } from '../../core/types';
import { RESERVE } from './quota';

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

function setup(now: number, deps: Partial<StockFeedDeps>, market: { kind: 'us' | 'fx'; symbol: string; tf: '1m' | '1h' | '1w' } = { kind: 'us', symbol: 'AAPL', tf: '1h' }) {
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
    quota: { pollIntervalMs: () => 60_000, remaining: () => 800 },
    isVisible: () => true,
    now: () => Date.now(),
    ...deps,
  };
  const feed = new StockFeed(market.kind, market.symbol, market.tf, 'clave', h, full);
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
    expect((fetchSeries.mock.calls[0] as unknown[])[4]).toMatchObject({ startDate: old - 5 * H });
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
    expect((fetchSeries.mock.calls[0] as unknown[])[4]).toMatchObject({ startDate: C1430 - H - 5 * H });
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
    expect((fetchSeries.mock.calls[1] as unknown[])[4]).toMatchObject({ outputsize: 1500, startDate: C1430 - 5 * H });
    feed.stop();
  });

  it('sin tocar la app 10 min: pausa; al tocar, sigue', async () => {
    const fetchSeries = vi.fn(async () => series([c(C1430)]));
    const { feed, calls } = setup(OPEN, { fetchSeries, quota: { pollIntervalMs: () => IDLE_PAUSE_MS + 1000, remaining: () => 800 } });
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
    const { feed, calls } = setup(OPEN, { fetchSeries, quota: { pollIntervalMs: () => null, remaining: () => 800 } });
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

  it('divisas: se suscribe a OANDA, se mueve al segundo y aguanta 2 min de silencio antes de "Actualizado"', async () => {
    const f = fakeLive();
    const FRI_FX = Date.UTC(2026, 11, 4, 19, 30); // viernes, mercado de divisas abierto
    const fetchSeries = vi.fn(async () => series([c(sec(Date.UTC(2026, 11, 4, 19)), 1.0828)]));
    const fetchQuote = async () => ({ last: 1.0828, open: 1.082, high: 1.0857, low: 1.079 });
    const { calls, feed } = setup(FRI_FX, { fetchSeries, fetchQuote, live: f.live }, { kind: 'fx', symbol: 'EUR/USD', tf: '1h' });
    await vi.advanceTimersByTimeAsync(0);
    expect(f.subs.has('OANDA:EUR_USD')).toBe(true);
    calls.length = 0;
    f.subs.get('OANDA:EUR_USD')!({ s: 'OANDA:EUR_USD', p: 1.082835, t: FRI_FX + 1000, v: 0 });
    expect(calls).toContain('status:live');
    await vi.advanceTimersByTimeAsync(61_000);
    expect(calls).not.toContain('status:delayed');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls.at(-1)).toBe('status:delayed');
    feed.stop();
  });

  it('divisas semanales: los precios del domingo noche no tocan la vela de la semana pasada', async () => {
    const f = fakeLive();
    const SUN_NIGHT = Date.UTC(2026, 11, 6, 22, 30); // domingo, el mercado ya abrió (22:00 UTC en invierno)
    const lastWeek = sec(Date.UTC(2026, 10, 30)); // lunes 30 nov
    const fetchSeries = vi.fn(async () => series([c(lastWeek, 1.08)]));
    const fetchQuote = async () => ({ last: 1.08, open: 1.08, high: 1.085, low: 1.075 });
    const { calls, feed } = setup(SUN_NIGHT, { fetchSeries, fetchQuote, live: f.live }, { kind: 'fx', symbol: 'EUR/USD', tf: '1w' });
    await vi.advanceTimersByTimeAsync(0);
    calls.length = 0;
    f.subs.get('OANDA:EUR_USD')?.({ s: 'OANDA:EUR_USD', p: 1.081, t: SUN_NIGHT, v: 0 });
    expect(calls).not.toContain('candles:1');
    expect(calls).not.toContain('status:live');
    feed.stop();
  });

  it('al recargar, si Twelve Data aún no tiene la vela abierta en vivo guardada, no retrocede y sigue en vivo', async () => {
    const f = fakeLive();
    const FRI_FX = Date.UTC(2026, 11, 4, 19, 30);
    const liveOpened = sec(Date.UTC(2026, 11, 4, 19)); // guardada en la caché (abierta por el precio al segundo)
    const older = liveOpened - H;
    const readCache = async () => cached([c(older, 1.0827), c(liveOpened, 1.0829)], FRI_FX - 60_000);
    const fetchSeries = vi.fn(async () => series([c(older - H, 1.0826), c(older, 1.0827)])); // Twelve Data va por detrás
    const fetchQuote = async () => ({ last: 1.0829, open: 1.082, high: 1.0857, low: 1.079 });
    const { calls, feed } = setup(FRI_FX, { readCache, fetchSeries, fetchQuote, live: f.live }, { kind: 'fx', symbol: 'EUR/USD', tf: '1h' });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.some((x) => x.startsWith('error'))).toBe(false);
    // Se suscribe ya (base = la vela guardada) y la operación mueve esa misma vela.
    expect(f.subs.has('OANDA:EUR_USD')).toBe(true);
    calls.length = 0;
    f.subs.get('OANDA:EUR_USD')!({ s: 'OANDA:EUR_USD', p: 1.08295, t: FRI_FX + 1000, v: 0 });
    expect(calls).toContain('candles:1');
    expect(calls).toContain('status:live');
    feed.stop();
  });

  it('al recargar, las velas provisionales guardadas en caché se corrigen con las de Twelve Data', async () => {
    const f = fakeLive();
    const FRI_FX = Date.UTC(2026, 11, 4, 19, 30);
    const L = sec(Date.UTC(2026, 11, 4, 19));
    const flat = { time: L - H, open: 1.08, high: 1.08, low: 1.08, close: 1.08, volume: 0 }; // relleno provisional
    const readCache = async () => cached([c(L - 2 * H, 1.08), flat, c(L, 1.0829)], FRI_FX - 60_000);
    const real = { ...c(L - H, 1.0827), high: 1.0835 };
    const fetchSeries = vi.fn(async () => series([c(L - 2 * H, 1.08), real]));
    const fetchQuote = async () => ({ last: 1.0829, open: 1.082, high: 1.0857, low: 1.079 });
    const emitted: Candle[] = [];
    const { feed } = setup(FRI_FX, { readCache, fetchSeries, fetchQuote, live: f.live }, { kind: 'fx', symbol: 'EUR/USD', tf: '1h' });
    (feed as unknown as { h: StockFeedHandlers }).h.onCandles = (cs) => emitted.push(...cs);
    await vi.advanceTimersByTimeAsync(0);
    expect(emitted.find((x) => x.time === L - H)).toMatchObject({ close: 1.0827, high: 1.0835 });
    // Y la última que se emite sigue siendo la vela en vivo guardada (la cabecera no retrocede).
    expect(emitted.at(-1)?.time).toBe(L);
    feed.stop();
  });
});

describe('StockFeed.loadOlder (historia hacia atrás)', () => {
  const before = C1430;
  const page = (n: number, includeEnd: boolean) => {
    const out = Array.from({ length: n }, (_, i) => c(before - (n - i) * H));
    return includeEnd ? [...out.slice(1), c(before)] : out;
  };

  it('pide hasta antes de la primera vela, descarta la de end_date y deja la página llena', async () => {
    const fetchSeries = vi.fn(async (..._a: Parameters<StockFeedDeps['fetchSeries']>) => series(page(OLDER_PAGE + 1, true)));
    const { feed } = setup(SATURDAY, { fetchSeries: fetchSeries as never });
    await vi.advanceTimersByTimeAsync(0);
    fetchSeries.mockClear();
    const older = await feed.loadOlder(before);
    expect(fetchSeries).toHaveBeenCalledTimes(1);
    expect(fetchSeries.mock.calls[0][4]).toMatchObject({ endDate: before, outputsize: OLDER_PAGE + 1 });
    expect(older).toHaveLength(OLDER_PAGE);
    expect(older.every((x) => x.time < before)).toBe(true);
    feed.stop();
  });

  it('sin consultas de sobra (solo queda la reserva) no consulta y falla para reintentar luego', async () => {
    const fetchSeries = vi.fn(async () => series([]));
    const { feed } = setup(SATURDAY, { fetchSeries, quota: { pollIntervalMs: () => null, remaining: () => RESERVE + 5 } });
    await vi.advanceTimersByTimeAsync(0);
    fetchSeries.mockClear();
    await expect(feed.loadOlder(before)).rejects.toBeInstanceOf(TdError);
    expect(fetchSeries).not.toHaveBeenCalled();
    feed.stop();
  });

  it('"Data not found" antes de la primera vela = principio del histórico (lista vacía, no fallo)', async () => {
    const failing = setup(SATURDAY, {
      fetchSeries: vi.fn(async () => {
        throw new TdError('notfound', 'Data not found');
      }) as never,
    });
    await vi.advanceTimersByTimeAsync(0);
    await expect(failing.feed.loadOlder(before)).resolves.toEqual([]);
    failing.feed.stop();
  });

  it('divisas: las velas de fin de semana de una copia guardada antigua no se enseñan', async () => {
    // Viernes 4 dic 20:00 UTC → lunes 7 dic 01:00 UTC, guardadas antes del arreglo.
    const from = sec(Date.UTC(2026, 11, 4, 20, 0));
    const candles = Array.from({ length: 54 }, (_, i) => c(from + i * H));
    const fetchSeries = vi.fn(async () => series([]));
    const { feed, calls } = setup(Date.UTC(2026, 11, 7, 2, 0), { readCache: async () => cached(candles, Date.UTC(2026, 11, 7, 1, 30)), fetchSeries }, { kind: 'fx', symbol: 'EUR/USD', tf: '1h' });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toContain('history:6:stale');
    feed.stop();
  });

  it('divisas en 1 m: tras el fin de semana continúa la serie (no la sustituye por las pocas velas del domingo)', async () => {
    // Guardadas hasta el viernes 4 dic 21:59 UTC (cierre a las 22:00); se abre el domingo a las 22:05.
    const friLast = sec(Date.UTC(2026, 11, 4, 21, 59));
    const saved = Array.from({ length: 100 }, (_, i) => c(friLast - (99 - i) * 60));
    const sunOpen = sec(Date.UTC(2026, 11, 6, 22, 0));
    const fetchSeries = vi.fn(async () => series(Array.from({ length: 5 }, (_, i) => c(sunOpen + i * 60))));
    const { feed, calls } = setup(
      Date.UTC(2026, 11, 6, 22, 5),
      { readCache: async () => cached(saved, Date.UTC(2026, 11, 4, 22, 1)), fetchSeries },
      { kind: 'fx', symbol: 'EUR/USD', tf: '1m' },
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toContain('history:100:stale');
    expect(calls).toContain('candles:5');
    expect(calls.filter((x) => x.startsWith('history:'))).toEqual(['history:100:stale']);
    feed.stop();
  });
});

