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

  it('closeOverlaysThen: cierra la lección y Ajustes de debajo de una vez y luego sigue', async () => {
    const r = await boot('');
    const hash = location.hash;
    r.openOverlay('settings');
    r.openOverlay('lesson-doji');
    expect(history.state).toMatchObject({ overlay: 'lesson-doji', under: 'settings' });
    const done = new Promise<string | undefined>((resolve) => r.closeOverlaysThen(() => resolve(history.state?.overlay)));
    expect(await done).toBeUndefined();
    expect(location.hash).toBe(hash);
  });

  it('closeOverlaysThen sin capa: sigue al momento', async () => {
    const r = await boot('');
    let called = false;
    r.closeOverlaysThen(() => (called = true));
    expect(called).toBe(true);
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

  it('recargar una entrada propia no duplica la base', async () => {
    await boot('#/grafico/BINANCE:ETHUSDT');
    const len = history.length;
    // Recarga: mismo hash y mismo history.state.
    const r = await import('./router').then(async () => {
      vi.resetModules();
      const m = await import('./router');
      m.initRouter(FALLBACK);
      return m;
    });
    expect(history.length).toBe(len);
    expect(r.currentRoute()).toMatchObject({ symbol: 'ETHUSDT' });
    await back();
    expect(location.hash).toBe('#/mercados');
  });

  it('pestaña Mercados vuelve atrás si el gráfico se abrió desde la lista', async () => {
    const r = await boot('');
    r.navigate({ view: 'markets' }, { replace: true });
    r.navigate({ view: 'chart', exchange: 'BINANCE', symbol: 'SOLUSDT' }, { fromMarkets: true });
    const len = history.length;
    await new Promise<void>((resolve) => {
      window.addEventListener('popstate', () => resolve(), { once: true });
      r.goToTab({ view: 'markets' });
    });
    expect(location.hash).toBe('#/mercados');
    // Volver a abrir un gráfico desde la lista no deja entradas "Mercados" muertas.
    r.navigate({ view: 'chart', exchange: 'BINANCE', symbol: 'XRPUSDT' }, { fromMarkets: true });
    expect(history.length).toBe(len);
  });

  it('cerrar la búsqueda dos veces seguidas solo retrocede una', async () => {
    const r = await boot('');
    r.openOverlay('search');
    const spy = vi.spyOn(history, 'back');
    r.closeOverlay();
    r.closeOverlay();
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    await new Promise((res) => setTimeout(res, 20));
  });

  it('hash mal codificado → ruta de respaldo', async () => {
    await boot('#/grafico/%E0');
    expect(location.hash).toBe('#/grafico/BINANCE:BTCUSDT?tf=15m');
  });

  it('Gráfico → Ajustes → Mercados vuelve atrás sin duplicar Mercados', async () => {
    const r = await boot('');
    r.navigate({ view: 'markets' }, { replace: true });
    r.navigate({ view: 'chart', exchange: 'BINANCE', symbol: 'SOLUSDT' }, { fromMarkets: true });
    r.goToTab({ view: 'settings' });
    expect(location.hash).toBe('#/ajustes');
    expect(history.state?.fromMarkets).toBe(true);
    await new Promise<void>((resolve) => {
      window.addEventListener('popstate', () => resolve(), { once: true });
      r.goToTab({ view: 'markets' });
    });
    expect(location.hash).toBe('#/mercados');
  });

  it('la ayuda se apila encima de otra capa: atrás cierra la ayuda y la capa sigue abierta', async () => {
    const r = await boot('');
    r.openOverlay('indicators');
    r.openHelp('rsi');
    expect(history.state).toMatchObject({ overlay: 'indicators', help: 'rsi' });
    await back();
    expect(history.state?.overlay).toBe('indicators');
    expect(history.state?.help).toBeUndefined();
    await back();
    expect(history.state?.overlay).toBeUndefined();
  });

  it('closeHelp dos veces seguidas solo retrocede una', async () => {
    const r = await boot('');
    r.openHelp('vela');
    const spy = vi.spyOn(history, 'back');
    r.closeHelp();
    r.closeHelp();
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    await new Promise((res) => setTimeout(res, 20));
  });

  it('navegar con una ayuda abierta la sustituye (no queda debajo)', async () => {
    const r = await boot('');
    r.openHelp('volumen');
    const len = history.length;
    r.navigate({ view: 'markets' });
    expect(history.length).toBe(len);
    expect(history.state?.help).toBeUndefined();
  });
});
