import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReconnectingSocket, backoffDelay, type SocketState } from './ReconnectingSocket';

describe('backoffDelay', () => {
  it('crece exponencialmente con jitter entre 50 % y 100 %', () => {
    expect(backoffDelay(0, 30000, () => 0)).toBe(250);
    expect(backoffDelay(0, 30000, () => 1)).toBe(500);
    expect(backoffDelay(3, 30000, () => 1)).toBe(4000);
  });
  it('se limita al máximo', () => {
    expect(backoffDelay(20, 30000, () => 1)).toBe(30000);
  });
});

class FakeWS {
  static OPEN = 1;
  static instances: FakeWS[] = [];
  readyState = 0;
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
  message(data: string) {
    this.onmessage?.({ data });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.();
  }
  close() {
    this.readyState = 3;
  }
}

describe('ReconnectingSocket', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeWS.instances = [];
  });
  afterEach(() => vi.useRealTimers());

  function make(extra: { onResume?: () => void } = {}) {
    const states: SocketState[] = [];
    const messages: string[] = [];
    const sock = new ReconnectingSocket({
      url: 'wss://x',
      onMessage: (m) => messages.push(m),
      onState: (s) => states.push(s),
      WebSocketImpl: FakeWS as unknown as typeof WebSocket,
      staleMs: 15000,
      ...extra,
    });
    return { sock, states, messages };
  }

  it('conecta y entrega mensajes', () => {
    const { states, messages } = make();
    FakeWS.instances[0].open();
    FakeWS.instances[0].message('hola');
    expect(states).toEqual(['connecting', 'open']);
    expect(messages).toEqual(['hola']);
  });

  it('reconecta tras un corte y avisa para rellenar huecos', () => {
    const onResume = vi.fn();
    const { states } = make({ onResume });
    FakeWS.instances[0].open();
    FakeWS.instances[0].drop();
    expect(states.at(-1)).toBe('reconnecting');
    vi.advanceTimersByTime(600);
    expect(FakeWS.instances).toHaveLength(2);
    FakeWS.instances[1].open();
    expect(states.at(-1)).toBe('open');
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('el vigilante reconecta si no llegan mensajes en 15 s', () => {
    make();
    FakeWS.instances[0].open();
    vi.advanceTimersByTime(10000);
    FakeWS.instances[0].message('tick'); // reinicia el vigilante
    vi.advanceTimersByTime(14000);
    expect(FakeWS.instances).toHaveLength(1);
    vi.advanceTimersByTime(1500);
    expect(FakeWS.instances).toHaveLength(2);
  });

  it('close() detiene las reconexiones', () => {
    const { sock, states } = make();
    FakeWS.instances[0].open();
    sock.close();
    vi.advanceTimersByTime(60000);
    expect(FakeWS.instances).toHaveLength(1);
    expect(states.at(-1)).toBe('closed');
  });
});
