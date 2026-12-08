import { describe, expect, it } from 'vitest';
import { classifyTdError, fxEndDate, parseTdSeries, splitSearchResults, tdPrecision, tdTime } from './twelveData';

describe('parseTdSeries', () => {
  it('invierte el orden, pasa a segundos UTC, decimales de bolsa (2) y detecta el volumen', () => {
    const s = parseTdSeries(
      {
        meta: { symbol: 'AAPL', currency: 'USD', exchange: 'NASDAQ', type: 'Common Stock' },
        values: [
          { datetime: '2026-12-01 20:30:00', open: '350.89999', high: '351.57999', low: '350.5', close: '351.20999', volume: '4564474' },
          { datetime: '2026-12-01 19:30:00', open: '351.059998', high: '351.41000', low: '350.5', close: '350.875', volume: '38524780' },
        ],
        status: 'ok',
      },
      'us',
    );
    expect(s.candles.map((c) => c.time)).toEqual([tdTime('2026-12-01 19:30:00'), tdTime('2026-12-01 20:30:00')]);
    expect(s.candles[0].time).toBe(Date.UTC(2026, 11, 1, 19, 30) / 1000);
    expect(s.candles[1]).toMatchObject({ open: 350.89999, close: 351.20999, volume: 4564474 });
    expect(s.hasVolume).toBe(true);
    // Restos de coma flotante ("350.89999") no son decimales de verdad: las acciones se muestran con 2.
    expect(s.precision).toBe(2);
    expect(s.exchange).toBe('NASDAQ');
  });

  it('divisas sin volumen (0) y diarias con fecha sola', () => {
    const s = parseTdSeries(
      { values: [{ datetime: '2026-12-02', open: '1.08603', high: '1.08735', low: '1.08509', close: '1.08626' }] },
      'fx',
    );
    expect(s.hasVolume).toBe(false);
    expect(s.candles[0]).toMatchObject({ time: Date.UTC(2026, 11, 2) / 1000, volume: 0 });
    expect(s.precision).toBe(5);
  });

  it('acciones sin decimales en el texto: al menos 2', () => {
    const s = parseTdSeries({ values: [{ datetime: '2026-12-02', open: '351', high: '352', low: '350', close: '351', volume: '1' }] }, 'us');
    expect(s.precision).toBe(2);
  });

  it('descarta duplicados y desorden', () => {
    const v = (d: string) => ({ datetime: d, open: '1', high: '1', low: '1', close: '1' });
    const s = parseTdSeries({ values: [v('2026-12-02'), v('2026-12-02'), v('2026-12-01')] }, 'fx');
    expect(s.candles).toHaveLength(2);
  });
});

describe('classifyTdError', () => {
  it('clave, límites, plan y símbolo', () => {
    expect(classifyTdError(401, '**apikey** parameter is incorrect')).toBe('key');
    expect(classifyTdError(429, 'You have run out of API credits for the current minute.')).toBe('minute');
    expect(classifyTdError(429, 'You have run out of API credits for the day.')).toBe('day');
    expect(classifyTdError(403, 'This symbol is available exclusively with Pro plan. Consider upgrading.')).toBe('plan');
    expect(classifyTdError(404, 'symbol not found')).toBe('notfound');
  });
});

describe('splitSearchResults', () => {
  it('EE. UU. y divisas utilizables; otras bolsas contadas; cripto fuera', () => {
    const r = splitSearchResults([
      { symbol: 'AAPL', instrument_name: 'Apple Inc.', exchange: 'NASDAQ', instrument_type: 'Common Stock', country: 'United States', currency: 'USD' },
      { symbol: 'AAPL', instrument_name: 'Apple Inc.', exchange: 'NASDAQ', instrument_type: 'Common Stock', country: 'United States', currency: 'USD' },
      { symbol: 'SPY', instrument_name: 'SPDR S&P 500 ETF Trust', exchange: 'NYSE', instrument_type: 'ETF', country: 'United States', currency: 'USD' },
      { symbol: '0R2V', instrument_name: 'Apple Inc.', exchange: 'LSE', instrument_type: 'Common Stock', country: 'United Kingdom', currency: 'USD' },
      { symbol: 'EUR/USD', instrument_name: 'Euro / US Dollar', exchange: 'PHYSICAL CURRENCY', instrument_type: 'Physical Currency', country: '', currency: 'USD' },
      { symbol: 'BTC/USD', instrument_name: 'Bitcoin', exchange: 'Coinbase Pro', instrument_type: 'Digital Currency', country: '', currency: 'USD' },
    ]);
    expect(r.usable.map((x) => `${x.kind}:${x.symbol}:${x.typeLabel}`)).toEqual([
      'us:AAPL:Acción',
      'us:SPY:Fondo cotizado (ETF)',
      'fx:EUR/USD:Divisa',
    ]);
    expect(r.otherMarkets).toBe(1);
  });
});

describe('tdPrecision', () => {
  it('acciones: 2 (4 por debajo de 1 $); divisas: entre 2 y 5, como mucho 3 con precio alto', () => {
    expect(tdPrecision('us', 345.31, 0)).toBe(2);
    expect(tdPrecision('us', 0.4321, 0)).toBe(4);
    expect(tdPrecision('fx', 1.08626, 5)).toBe(5);
    expect(tdPrecision('fx', 1.08, 8)).toBe(5);
    expect(tdPrecision('fx', 155.123, 6)).toBe(3);
    expect(tdPrecision('fx', 1.1, 1)).toBe(2);
  });
});

describe('isNoDataError', () => {
  it('reconoce "no hay datos en esas fechas" (no es un fallo: no hay velas nuevas)', async () => {
    const { TdError, isNoDataError } = await import('./twelveData');
    expect(isNoDataError(new TdError('other', 'No data is available on the specified dates. Try setting different start/end dates.'))).toBe(true);
    expect(isNoDataError(new TdError('key', 'Invalid API key'))).toBe(false);
    // Antes de la primera vela de la historia (p. ej. Apple antes de 1980).
    expect(isNoDataError(new TdError('notfound', 'Data not found'))).toBe(true);
    expect(isNoDataError(new TdError('notfound', 'Symbol not found: XYZ'))).toBe(false);
    expect(isNoDataError(new Error('No data is available'))).toBe(false);
  });
});

describe('fxEndDate (divisas: no pedir un tramo que cae entero en fin de semana)', () => {
  const s = (iso: string) => Date.parse(iso) / 1000;
  const FRI_CLOSE = s('2026-12-04T22:00:00Z');
  it('sin fechas, en fin de semana: hasta el cierre del viernes', () => {
    expect(fxEndDate({}, s('2026-12-06T15:00:00Z'))).toBe(FRI_CLOSE);
  });
  it('historia hacia atrás desde la apertura del domingo: hasta el cierre del viernes', () => {
    expect(fxEndDate({ endDate: s('2026-12-06T22:00:00Z') }, s('2026-12-08T10:00:00Z'))).toBe(FRI_CLOSE);
  });
  it('poniéndose al día desde el viernes, en sábado: hasta el cierre', () => {
    expect(fxEndDate({ startDate: s('2026-12-04T21:55:00Z') }, s('2026-12-05T12:00:00Z'))).toBe(FRI_CLOSE);
  });
  it('entre semana, o si lo pedido empieza después del cierre: sin cambios', () => {
    expect(fxEndDate({}, s('2026-12-02T12:00:00Z'))).toBeUndefined();
    expect(fxEndDate({ endDate: s('2026-12-02T12:00:00Z') }, s('2026-12-08T10:00:00Z'))).toBe(s('2026-12-02T12:00:00Z'));
    expect(fxEndDate({ startDate: s('2026-12-05T10:00:00Z') }, s('2026-12-05T12:00:00Z'))).toBeUndefined();
  });
});

