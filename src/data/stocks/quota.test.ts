import { describe, expect, it } from 'vitest';
import { MIN_POLL_MS, PER_DAY, Quota, RESERVE, msToUtcMidnight } from './quota';

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('Quota', () => {
  it('8 por minuto: la novena espera a que salga la primera del minuto', () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const q = new Quota(mem(), () => t);
    for (let i = 0; i < 8; i++) {
      expect(q.check().ok).toBe(true);
      q.spend();
      t += 1000;
    }
    const c = q.check();
    expect(c).toMatchObject({ ok: false, reason: 'minute' });
    t = Date.UTC(2026, 11, 2, 10, 1, 0) + 100;
    expect(q.check().ok).toBe(true);
  });

  it('reservar antes de pedir: la segunda petición simultánea ya ve el hueco ocupado; sin red se devuelve', () => {
    const t = Date.UTC(2026, 11, 2, 10, 0, 0);
    const q = new Quota(mem(), () => t);
    for (let i = 0; i < 7; i++) q.spend();
    expect(q.check().ok).toBe(true);
    const at = q.spend(); // la 8.ª, reservada antes de su fetch
    expect(q.check()).toMatchObject({ ok: false, reason: 'minute' }); // la 9.ª simultánea espera
    q.refund(at); // no llegó al servidor
    expect(q.check().ok).toBe(true);
    expect(q.used()).toBe(7);
  });

  it('800 al día y se reinicia a las 00:00 UTC; compartido entre instancias (pestañas)', () => {
    let t = Date.UTC(2026, 11, 2, 23, 0, 0);
    const store = mem();
    const a = new Quota(store, () => t);
    const b = new Quota(store, () => t);
    a.sync(PER_DAY - 1);
    expect(b.remaining()).toBe(1);
    b.spend();
    expect(a.check()).toMatchObject({ ok: false, reason: 'day', waitMs: 3600_000 });
    t = Date.UTC(2026, 11, 3, 0, 0, 1);
    expect(a.remaining()).toBe(PER_DAY);
  });

  it('429 del servidor: minuto → hasta el minuto siguiente; día → hasta medianoche UTC', () => {
    let t = Date.UTC(2026, 11, 2, 10, 0, 30);
    const q = new Quota(mem(), () => t);
    q.serverLimit('minute');
    expect(q.check()).toMatchObject({ ok: false, reason: 'minute' });
    t = Date.UTC(2026, 11, 2, 10, 1, 1);
    expect(q.check().ok).toBe(true);
    q.serverLimit('day');
    expect(q.remaining()).toBe(0);
    expect(q.check()).toMatchObject({ ok: false, reason: 'day' });
  });

  it('intervalo de sondeo según lo que queda hasta medianoche (mínimo 60 s; sin sobrantes, null)', () => {
    const t = Date.UTC(2026, 11, 2, 12, 0, 0); // quedan 12 h
    const q = new Quota(mem(), () => t);
    // 800 − 100 de reserva = 700 para 12 h → ~61,7 s.
    expect(q.pollIntervalMs()).toBe(Math.ceil(msToUtcMidnight(t) / (PER_DAY - RESERVE)));
    q.sync(PER_DAY - RESERVE - 10); // 10 de sobra para 12 h → 72 min
    expect(q.pollIntervalMs()).toBe(Math.ceil((12 * 3600_000) / 10));
    q.sync(PER_DAY - RESERVE);
    expect(q.pollIntervalMs()).toBeNull();
    const late = new Quota(mem(), () => Date.UTC(2026, 11, 2, 23, 59, 0));
    expect(late.pollIntervalMs()).toBe(MIN_POLL_MS);
  });
});
