// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Router = typeof import('./router');

const FALLBACK = { view: 'chart' as const, exchange: 'BINANCE', symbol: 'BTCUSDT', tf: '15m' as const };

/** Carga el router desde cero con el hash dado (como al abrir la app). */
async function boot(hash: string): Promise<Router> {
  vi.resetModules();
  history.replaceState(null, '', `/${hash}`);
  const r = await import('./router');
  r.initRouter(FALLBACK);
  return r;
}

/** history.back() es asíncrono: espera al popstate. */
function back() {
  return new Promise<void>((resolve) => {
    window.addEventListener('popstate', () => resolve(), { once: true });
    history.back();
  });
}

describe('router', () => {
  beforeEach(() => {
    history.replaceState(null, '', '/');
  });

  it('sin ruta: usa la de respaldo sin añadir historial', async () => {
    const len = history.length;
    const r = await boot('');
    expect(location.hash).toBe('#/grafico/BINANCE:BTCUSDT?tf=15m');
    expect(history.length).toBe(len);
    expect(r.currentRoute()).toMatchObject({ symbol: 'BTCUSDT' });
  });

  it('enlace profundo: "atrás" lleva a Mercados en vez de salir de la app', async () => {
    await boot('#/grafico/BINANCE:ETHUSDT?tf=1h');
    expect(location.hash).toBe('#/grafico/BINANCE:ETHUSDT?tf=1h');
    await back();
    expect(location.hash).toBe('#/mercados');
  });

  it('"atrás" con la búsqueda abierta la cierra y deja la ruta igual', async () => {
    const r = await boot('');
    const hash = location.hash;
    r.openOverlay('search');
    expect(history.state).toMatchObject({ overlay: 'search' });
    await back();
    expect(history.state?.overlay).toBeUndefined();
    expect(location.hash).toBe(hash);
  });

  it('elegir en la búsqueda sustituye la entrada de la capa (sin doble retroceso)', async () => {
    const r = await boot('');
    r.openOverlay('search');
    const len = history.length;
    r.navigate({ view: 'chart', exchange: 'BINANCE', symbol: 'SOLUSDT' });
    expect(history.length).toBe(len);
    expect(history.state?.overlay).toBeUndefined();
    expect(location.hash).toBe('#/grafico/BINANCE:SOLUSDT');
    await back();
    expect(location.hash).toBe('#/grafico/BINANCE:BTCUSDT?tf=15m');
  });

  it('cambiar de pestaña con replace no acumula entradas', async () => {
    const r = await boot('');
    const len = history.length;
    for (let i = 0; i < 3; i++) {
      r.navigate({ view: 'markets' }, { replace: true });
      r.navigate(FALLBACK, { replace: true });
    }
    expect(history.length).toBe(len);
  });

  it('closeOverlay no retrocede si no hay capa abierta', async () => {
    const r = await boot('');
    const spy = vi.spyOn(history, 'back');
    r.closeOverlay();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
