import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinnhubLive, type FinnhubLiveDeps } from './finnhubLive';

class FakeWS {
  static OPEN = 1;
  static instances: FakeWS[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeWS.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  fail() {
    this.readyState = 3;
    this.onclose?.();
  }
  msg(o: unknown) {
    this.onmessage?.({ data: JSON.stringify(o) });
  }
  send(d: string) {
    this.sent.push(d);
  }
  close() {
    this.readyState = 3;
  }
}

/** Candado falso con "robar": la petición anterior se rechaza con AbortError. */
function fakeLocks() {
  let holder: { reject: (e: unknown) => void; release: () => void } | null = null;
  return {
    request: (_n: string, _o: { steal?: boolean }, cb: () => Promise<void>) =>
      new Promise<unknown>((resolve, reject) => {
        if (holder) {
          const e = new Error('robado');
          e.name = 'AbortError';
          holder.reject(e);
        }
        const me = { reject, release: () => resolve(undefined) };
        holder = me;
        void Promise.resolve().then(() => cb().then(() => {
          if (holder === me) holder = null;
          me.release();
        }));
      }),
  };
}

let visible = true;
let visCbs: (() => void)[] = [];
function make(extra: Partial<FinnhubLiveDeps> = {}) {
  return new FinnhubLive({
    WebSocketImpl: FakeWS as unknown as typeof WebSocket,
    locks: null,
    testKey: async () => 'ok',
    isVisible: () => visible,
    onVisibility: (cb) => {
      visCbs.push(cb);
      return () => {};
    },
    ...extra,
  });
}
const last = () => FakeWS.instances[FakeWS.instances.length - 1];

beforeEach(() => {
  vi.useFakeTimers();
  FakeWS.instances = [];
  visible = true;
  visCbs = [];
});
afterEach(() => vi.useRealTimers());

describe('FinnhubLive', () => {
  it('sin clave o sin suscripciones no conecta; con ambas, sí (clave solo en la URL del WS)', () => {
    const f = make();
    f.subscribe('AAPL', () => {});
    expect(FakeWS.instances).toHaveLength(0);
    f.setKey('CLAVE');
    expect(last().url).toBe('wss://ws.finnhub.io?token=CLAVE');
  });

  it('suscribe al abrir, reparte operaciones por símbolo y da de baja con retraso', async () => {
    const f = make();
    f.setKey('K');
    const got: number[] = [];
    const un = f.subscribe('AAPL', (t) => got.push(t.p));
    f.subscribe('MSFT', () => got.push(-1));
    last().open();
    expect(f.getStatus()).toBe('open');
    expect(last().sent).toEqual(['{"type":"subscribe","symbol":"AAPL"}', '{"type":"subscribe","symbol":"MSFT"}']);
    last().msg({ type: 'trade', data: [{ s: 'AAPL', p: 231.5, t: 1, v: 1 }] });
    expect(got).toEqual([231.5]);
    un();
    expect(last().sent).toHaveLength(2); // aún no
    await vi.advanceTimersByTimeAsync(2100);
    expect(last().sent.at(-1)).toBe('{"type":"unsubscribe","symbol":"AAPL"}');
  });

  it('volver a pedir el mismo símbolo antes de 2 s no lo da de baja (cambio de temporalidad)', async () => {
    const f = make();
    f.setKey('K');
    const un = f.subscribe('AAPL', () => {});
    last().open();
    un();
    f.subscribe('AAPL', () => {});
    await vi.advanceTimersByTimeAsync(3000);
    expect(last().sent.filter((x) => x.includes('unsubscribe'))).toEqual([]);
  });

  it('sin suscripciones cierra a los 30 s', async () => {
    const f = make();
    f.setKey('K');
    const un = f.subscribe('AAPL', () => {});
    last().open();
    un();
    await vi.advanceTimersByTimeAsync(29_000);
    expect(f.getStatus()).toBe('open'); // baja a los 2 s + 30 s de margen
    await vi.advanceTimersByTimeAsync(4_000);
    expect(f.getStatus()).toBe('off');
    expect(last().readyState).toBe(3);
  });

  it('3 cierres sin abrir → pregunta a /quote: clave no válida (y deja de intentarlo)', async () => {
    const testKey = vi.fn(async () => 'invalid' as const);
    const f = make({ testKey });
    f.setKey('MALA');
    f.subscribe('AAPL', () => {});
    for (let i = 0; i < 3; i++) {
      last().fail();
      await vi.advanceTimersByTimeAsync(31_000);
    }
    expect(testKey).toHaveBeenCalledWith('MALA');
    expect(f.getStatus()).toBe('invalid');
    const n = FakeWS.instances.length;
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(FakeWS.instances.length).toBe(n);
  });

  it('clave buena pero rechazada → "en uso en otro sitio" y reintento a los 5 min', async () => {
    const f = make({ testKey: async () => 'ok' });
    f.setKey('K');
    f.subscribe('AAPL', () => {});
    for (let i = 0; i < 3; i++) {
      last().fail();
      await vi.advanceTimersByTimeAsync(31_000);
    }
    expect(f.getStatus()).toBe('elsewhere');
    const n = FakeWS.instances.length;
    await vi.advanceTimersByTimeAsync(5 * 60_000 + 100);
    expect(FakeWS.instances.length).toBe(n + 1);
  });

  it('al ocultarse la pestaña cierra; al volver, conecta otra vez', async () => {
    const f = make();
    f.setKey('K');
    f.subscribe('AAPL', () => {});
    last().open();
    visible = false;
    visCbs.forEach((c) => c());
    expect(f.getStatus()).toBe('other-tab');
    expect(last().readyState).toBe(3);
    visible = true;
    visCbs.forEach((c) => c());
    expect(FakeWS.instances).toHaveLength(2);
  });

  it('con candado: la pestaña que lo roba se queda la conexión y la otra lo suelta', async () => {
    const locks = fakeLocks();
    const a = make({ locks });
    const b = make({ locks });
    a.setKey('K');
    a.subscribe('AAPL', () => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeWS.instances).toHaveLength(1);
    b.setKey('K');
    b.subscribe('AAPL', () => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(a.getStatus()).toBe('other-tab');
    expect(FakeWS.instances).toHaveLength(2);
    expect(FakeWS.instances[0].readyState).toBe(3);
  });
});

describe('FinnhubLive (revisión)', () => {
  it('cambiar la clave con la conexión abierta no se roba el candado a sí misma', async () => {
    const locks = fakeLocks();
    const f = make({ locks });
    f.setKey('K1');
    f.subscribe('AAPL', () => {});
    await vi.advanceTimersByTimeAsync(0);
    last().open();
    f.setKey('K2');
    await vi.advanceTimersByTimeAsync(0);
    expect(f.getStatus()).not.toBe('other-tab');
    expect(last().url).toBe('wss://ws.finnhub.io?token=K2');
    last().open();
    expect(f.getStatus()).toBe('open');
  });

  it('tras diagnosticar no queda ninguna conexión abierta a escondidas', async () => {
    const f = make({ testKey: async () => 'invalid' });
    f.setKey('MALA');
    f.subscribe('AAPL', () => {});
    for (let i = 0; i < 3; i++) {
      last().fail();
      await vi.advanceTimersByTimeAsync(31_000);
    }
    await vi.advanceTimersByTimeAsync(60_000);
    const abiertas = FakeWS.instances.filter((w) => w.readyState !== 3 && w.onopen);
    expect(abiertas).toHaveLength(0);
  });
});
