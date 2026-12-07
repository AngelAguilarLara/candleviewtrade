import { useEffect, useRef, useState } from 'react';
import { CompareChart } from '../../chart/compareChart';
import { alignStarts, COMPARE_PERIODS, MAX_COMPARE, normalize, totalChange, type ComparePeriod, type ComparePoint } from '../../core/compare';
import { formatPercent } from '../../core/format/price';
import { cryptoName } from '../../core/marketNames';
import { loadCompareCandles } from '../../data/compare';
import { splitMarketId, useWatchlist } from '../../state/watchlistStore';
import { Sheet } from '../../ui/Sheet';

/** Colores de los indicadores (Okabe-Ito, seguros para daltonismo), uno por línea. */
const COLORS = ['--ind-ema', '--ind-rsi', '--ind-sma', '--ind-bb'];
const POPULAR = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT'];

const baseOf = (symbol: string) => symbol.replace(/USDT$/, '');
const nameOf = (symbol: string) => cryptoName(baseOf(symbol)) ?? baseOf(symbol);

type Loaded = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; lines: { symbol: string; points: ComparePoint[] }[] };

/**
 * Comparar criptomonedas: cuánto ha cambiado cada una en el mismo periodo, todas desde 0 %. Para ver de un
 * vistazo si "todo el mercado" se mueve a la vez o solo una moneda. Describe el pasado; no dice qué irá mejor.
 */
export function CompareSheet({ initial, onClose }: { initial: string | null; onClose: () => void }) {
  const favorites = useWatchlist((s) => s.favorites);
  const start = initial && initial.endsWith('USDT') ? initial : 'BTCUSDT';
  const [symbols, setSymbols] = useState<string[]>(() => [start, start === 'BTCUSDT' ? 'ETHUSDT' : 'BTCUSDT']);
  const [period, setPeriod] = useState<ComparePeriod>('30d');
  const [state, setState] = useState<Loaded>({ kind: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const ctl = new AbortController();
    setState({ kind: 'loading' });
    Promise.all(symbols.map((s) => loadCompareCandles(s, period, ctl.signal)))
      .then((all) => {
        const aligned = alignStarts(all);
        setState({ kind: 'ok', lines: symbols.map((symbol, i) => ({ symbol, points: normalize(aligned[i]) })) });
      })
      .catch(() => {
        if (!ctl.signal.aborted) setState({ kind: 'error' });
      });
    return () => ctl.abort();
  }, [symbols, period, retry]);

  // Opciones para añadir: favoritos de cripto en USDT y las más conocidas, sin repetir.
  const options = [
    ...new Set([
      ...favorites.map(splitMarketId).filter((m) => m.exchange === 'BINANCE' && m.symbol.endsWith('USDT')).map((m) => m.symbol),
      ...POPULAR,
    ]),
  ].filter((s) => !symbols.includes(s));

  const periodLabel = COMPARE_PERIODS.find((p) => p.id === period)!.label;
  const ranked =
    state.kind === 'ok'
      ? state.lines
          .map((l) => ({ symbol: l.symbol, pct: totalChange(l.points) }))
          .filter((x): x is { symbol: string; pct: number } => x.pct !== null)
          .sort((a, b) => b.pct - a.pct)
      : [];

  return (
    <Sheet title="Comparar criptomonedas" onClose={onClose}>
      <div className="flex flex-col gap-3 px-4 pt-1 pb-4 text-sm">
        <p className="leading-relaxed text-muted">
          Todas empiezan en 0 % para poder compararlas aunque sus precios sean muy distintos. Así se ve si se mueven a la vez o cada una
          por su lado.
        </p>

        <div className="flex flex-wrap gap-1.5" aria-label="Criptomonedas comparadas">
          {symbols.map((s, i) => (
            <span key={s} className="flex min-h-10 items-center gap-1.5 rounded-full border border-border pr-1 pl-3">
              <span className="size-2.5 rounded-full" style={{ background: `var(${COLORS[i]})` }} aria-hidden />
              <span className="font-medium">{nameOf(s)}</span>
              {symbols.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setSymbols((xs) => xs.filter((x) => x !== s))}
                  aria-label={`Quitar ${nameOf(s)} de la comparación`}
                  className="grid size-8 place-items-center rounded-full text-muted hover:text-text"
                >
                  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              ) : null}
            </span>
          ))}
          {symbols.length < MAX_COMPARE && options.length ? (
            <label className="flex min-h-10 items-center rounded-full bg-surface-2 px-3 text-muted">
              <span className="sr-only">Añadir una criptomoneda</span>
              <select
                value=""
                onChange={(e) => e.target.value && setSymbols((xs) => [...xs, e.target.value])}
                className="min-h-10 bg-transparent font-medium text-text"
              >
                <option value="">+ Añadir</option>
                {options.map((s) => (
                  <option key={s} value={s}>
                    {nameOf(s)} ({baseOf(s)})
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="flex gap-1 rounded-lg bg-surface p-0.5 text-xs" role="group" aria-label="Periodo">
          {COMPARE_PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`min-h-10 flex-1 rounded-md font-medium ${period === p.id ? 'bg-surface-2 text-text shadow-sm' : 'text-muted'}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {state.kind === 'error' ? (
          <div className="rounded-xl border border-border p-4">
            <p>No se han podido cargar los precios. Comprueba la conexión.</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="mt-2 min-h-10 rounded-xl bg-accent-solid px-4 font-medium text-white">
              Reintentar
            </button>
          </div>
        ) : (
          <CompareChartView lines={state.kind === 'ok' ? state.lines : null} dailyOrMore={period === '1y'} />
        )}

        {ranked.length ? (
          <section aria-label={`Cambio en ${periodLabel}`}>
            <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">En {periodLabel}</h3>
            <ul className="flex flex-col">
              {ranked.map((r) => (
                <li key={r.symbol} className="flex min-h-9 items-center gap-2 border-b border-border/60 last:border-0">
                  <span className="size-2.5 rounded-full" style={{ background: `var(${COLORS[symbols.indexOf(r.symbol)]})` }} aria-hidden />
                  <span className="flex-1">{nameOf(r.symbol)}</span>
                  <span className={`num font-medium ${r.pct > 0 ? 'text-up' : r.pct < 0 ? 'text-down' : 'text-muted'}`}>
                    <span aria-hidden>{r.pct > 0 ? '▲ ' : r.pct < 0 ? '▼ ' : ''}</span>
                    {formatPercent(r.pct)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="text-xs leading-relaxed text-muted">
          Cuenta lo que ya pasó. Que una haya subido más no dice cuál lo hará después: no es una recomendación.
        </p>
      </div>
    </Sheet>
  );
}

function CompareChartView({ lines, dailyOrMore }: { lines: { symbol: string; points: ComparePoint[] }[] | null; dailyOrMore: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<CompareChart | null>(null);
  useEffect(() => {
    const chart = new CompareChart(ref.current!);
    chartRef.current = chart;
    return () => {
      chart.destroy();
      chartRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (!lines) return;
    // El color va por la posición en la lista elegida (la misma que en los chips).
    chartRef.current?.setLines(
      lines.map((l, i) => ({ id: l.symbol, colorVar: COLORS[i], points: l.points })),
      dailyOrMore,
    );
  }, [lines, dailyOrMore]);
  return (
    <div className="relative">
      <div ref={ref} className="h-60 w-full" aria-label="Gráfico de comparación: cambio en % desde el inicio del periodo" role="img" />
      {!lines ? <div className="skeleton absolute inset-0 rounded-lg" aria-label="Cargando" /> : null}
    </div>
  );
}
