import { useEffect, useMemo, useReducer, type MutableRefObject } from 'react';
import { shortcutsBlocked } from '../../app/shortcuts';
import type { ChartController, ChartTap } from '../../chart/chartController';
import {
  distancePct,
  lineSide,
  MAX_LINES_PER_MARKET,
  nudgeStep,
  roundPrice,
  SIDE_LABEL,
  type PriceLineDrawing,
} from '../../core/drawings';
import { formatPrice } from '../../core/format/price';
import { kindOfExchange } from '../../core/market';
import { TREND_LABEL, trendDir, type TrendLine } from '../../core/trendLines';
import { openOverlay } from '../../app/router';
import { useAlerts } from '../../state/alertsStore';
import { useDrawings, useDrawUi } from '../../state/drawingsStore';
import { useLiveMarket } from '../../state/liveMarket';
import { marketId } from '../../state/watchlistStore';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';
import { useToast } from '../../ui/toast';

const NONE: PriceLineDrawing[] = [];
const NO_TRENDS: TrendLine[] = [];
const pct1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Supr y las flechas solo valen con el foco en el gráfico o en nada (la página): en la lista de mercados
 * las flechas cambian de mercado, y Supr en un botón no debe borrar una línea.
 */
function chartHasFocus(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return !t || t === document.body || !!t.closest('[data-chart-scope]');
}

/**
 * Techos y suelos que dibuja el usuario: conecta las líneas guardadas con el gráfico y enseña la barra
 * para colocarlas, moverlas, ponerles un aviso o borrarlas. Sin arrastre con el dedo (chocaría con
 * desplazar el gráfico): se toca la línea y se mueve con ▲/▼ o con «Mover» y un toque.
 */
export function DrawingLayer({
  ctrl,
  tapRef,
  viewMovedRef,
  exchange,
  symbol,
  active,
}: {
  ctrl: ChartController | null;
  tapRef: MutableRefObject<((tap: ChartTap) => void) | null>;
  viewMovedRef: MutableRefObject<(() => void) | null>;
  exchange: string;
  symbol: string;
  /** false con el gráfico oculto (otra pestaña en el móvil) o sin clave: sin barras ni teclas. */
  active: boolean;
}) {
  const market = marketId(exchange, symbol);
  const lines = useDrawings((s) => s.lines[market]) ?? NONE;
  const trends = useDrawings((s) => s.trends[market]) ?? NO_TRENDS;
  const mode = useDrawUi((s) => s.mode);
  const kind = useDrawUi((s) => s.kind);
  const selected = useDrawUi((s) => s.selected);
  const draft = useDrawUi((s) => s.draft);
  const point = useDrawUi((s) => s.point);
  const alerts = useAlerts((s) => s.alerts);
  const alertPrices = useMemo(() => alerts.filter((a) => a.market === market).map((a) => a.target), [alerts, market]);
  const sel = (selected?.kind === 'h' && lines.find((l) => l.id === selected.id)) || null;
  const selT = (selected?.kind === 'trend' && trends.find((l) => l.id === selected.id)) || null;
  /** Cripto no cierra nunca: una inclinada que empieza antes de lo cargado se puede alargar hacia atrás sin huecos. */
  const allDay = kindOfExchange(exchange) === 'crypto';

  // Otro mercado: fuera la línea elegida y el modo.
  useEffect(() => {
    useDrawUi.setState({ mode: null, selected: null, draft: null });
  }, [market]);
  // Gráfico oculto: nada a medias (una línea elegida invisible se movería con las flechas).
  useEffect(() => {
    if (!active && (mode || selected)) useDrawUi.setState({ mode: null, selected: null, draft: null });
  }, [active, mode, selected]);
  // Al desplazar o ampliar, la barra se recoloca (arriba/abajo, «fuera de la vista»); una vez por fotograma.
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let frame: number | null = null;
    viewMovedRef.current = () => {
      if (frame === null && useDrawUi.getState().selected)
        frame = requestAnimationFrame(() => {
          frame = null;
          redraw();
        });
    };
    return () => {
      viewMovedRef.current = null;
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [viewMovedRef]);
  // La elegida ya no existe (borrada, deshecha): nada elegido.
  useEffect(() => {
    if (selected && !sel && !selT) useDrawUi.getState().select(null);
  }, [selected, sel, selT]);

  useEffect(() => {
    ctrl?.setUserLines(lines, sel ? sel.id : null, alertPrices);
  }, [ctrl, lines, sel, alertPrices]);
  useEffect(() => {
    ctrl?.setTrendLines(trends, selT ? selT.id : null, draft, allDay);
  }, [ctrl, trends, selT, draft, allDay]);
  useEffect(() => {
    ctrl?.setSnap(mode !== null);
  }, [ctrl, mode]);

  const toast = useToast((s) => s.show);
  const meta = useLiveMarket((s) => (s.meta && s.meta.symbol === symbol ? s.meta : null));
  const precision = meta?.precision ?? (exchange === 'FX' ? 5 : 2);
  /** Decimales de ESTE mercado, o null si aún no se saben (entonces no se redondea). */
  const known = meta ? meta.precision : null;

  useEffect(() => {
    const full = (r: 'market' | 'total') =>
      toast(
        r === 'market'
          ? `Has llegado al máximo de ${MAX_LINES_PER_MARKET} líneas en este mercado (contando las inclinadas): borra alguna antes.`
          : 'Has llegado al máximo de líneas guardadas: borra alguna de otro mercado.',
      );
    tapRef.current = (tap) => {
      const ui = useDrawUi.getState();
      const store = useDrawings.getState();
      const at = tap.time === null ? null : { t: tap.time, price: roundPrice(tap.price, known) };
      if (ui.mode === 'place' && ui.kind === 'trend') {
        if (!at) return;
        // Primer toque: se marca el punto; segundo: la línea.
        if (!ui.draft) return ui.setDraft(at);
        const r = store.addTrend(market, ui.draft, at);
        if ('same' in r) return toast('Ese punto es de la misma vela que el primero: elige otra vela.');
        if ('full' in r) {
          ui.setMode(null);
          return full(r.full);
        }
        ui.select({ kind: 'trend', id: r.id });
        if (!store.trendHinted) {
          store.setTrendHinted();
          toast('Línea puesta. Es tu dibujo, no una predicción: el precio la cruza a menudo.', undefined, 7000);
        }
        return;
      }
      if (ui.mode === 'place') {
        const r = store.add(market, roundPrice(tap.price, known));
        if ('full' in r) {
          ui.setMode(null);
          return full(r.full);
        }
        ui.select({ kind: 'h', id: r.id });
        if (!store.hinted) {
          store.setHinted();
          toast('Línea puesta. Es tu marca, no una señal: el precio la atraviesa a menudo.', undefined, 7000);
        }
        return;
      }
      if (ui.mode === 'move' && ui.selected) {
        if (ui.selected.kind === 'h') store.move(market, ui.selected.id, roundPrice(tap.price, known));
        else if (at && store.moveTrendPoint(market, ui.selected.id, ui.point, at) === 'same')
          return toast('Ahí está el otro extremo de la línea: elige otra vela.');
        useDrawUi.setState({ mode: null });
        return;
      }
      const cur = ui.selected;
      if (tap.trendId)
        ui.select(cur?.kind === 'trend' && cur.id === tap.trendId ? null : { kind: 'trend', id: tap.trendId });
      else if (tap.lineId) ui.select(cur?.kind === 'h' && cur.id === tap.lineId ? null : { kind: 'h', id: tap.lineId });
      else if (cur) ui.select(null);
    };
    return () => {
      tapRef.current = null;
    };
  }, [tapRef, market, toast, known]);

  // Teclado (PC): Esc sale; con una línea elegida, Supr la borra y ↑/↓ la mueven.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!active || e.defaultPrevented || shortcutsBlocked(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const ui = useDrawUi.getState();
      if (e.key === 'Escape' && (ui.mode || ui.selected)) {
        // Con el primer punto de una inclinada puesto, Esc solo quita ese punto.
        if (ui.draft) ui.setDraft(null);
        else if (ui.mode) ui.setMode(null);
        else ui.select(null);
        return;
      }
      if (!ui.selected || ui.mode || !chartHasFocus(e)) return;
      const { kind: k, id } = ui.selected;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (k === 'h') removeLine(id);
        else removeTrend(id);
      } else if (k === 'h' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        nudge(id, e.key === 'ArrowUp' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const label = exchange === 'US' ? symbol : meta ? `${meta.base}/${meta.quote}` : symbol;
  // Solo hace falta el precio con una línea elegida (así no se repinta con cada tic sin barra).
  const last = useLiveMarket((s) => ((sel || selT) && s.last ? s.last.close : null));
  const live = useLiveMarket((s) => s.dataAt === null && (s.status === 'live' || s.status === 'delayed'));

  function removeLine(id: string) {
    const gone = (useDrawings.getState().lines[market] ?? []).find((l) => l.id === id);
    if (!gone) return;
    useDrawings.getState().remove(market, id);
    // Deshacer devuelve solo esa línea (lo que se haya cambiado después se queda).
    const undo = () => {
      const now = useDrawings.getState().lines[market] ?? [];
      if (!now.some((l) => l.id === id)) useDrawings.getState().restore(market, [...now, gone]);
    };
    toast('Línea borrada', { label: 'Deshacer', run: undo }, 6000);
  }
  function removeTrend(id: string) {
    const gone = (useDrawings.getState().trends[market] ?? []).find((l) => l.id === id);
    if (!gone) return;
    useDrawings.getState().removeTrend(market, id);
    const undo = () => {
      const now = useDrawings.getState().trends[market] ?? [];
      if (!now.some((l) => l.id === id)) useDrawings.getState().restoreTrends(market, [...now, gone]);
    };
    toast('Línea borrada', { label: 'Deshacer', run: undo }, 6000);
  }
  function clearAll() {
    const s = useDrawings.getState();
    const before = s.lines[market] ?? [];
    const beforeT = s.trends[market] ?? [];
    const n = before.length + beforeT.length;
    s.clear(market);
    useDrawUi.getState().setMode(null);
    toast(
      n === 1 ? 'Línea quitada' : `${n} líneas quitadas`,
      {
        label: 'Deshacer',
        run: () => {
          useDrawings.getState().restore(market, before);
          useDrawings.getState().restoreTrends(market, beforeT);
        },
      },
      6000,
    );
  }
  function nudge(id: string, dir: 1 | -1) {
    const l = (useDrawings.getState().lines[market] ?? []).find((x) => x.id === id);
    if (l) useDrawings.getState().move(market, id, roundPrice(l.price + dir * nudgeStep(l.price, precision), known));
  }
  function addAlert(price: number) {
    if (!live || last === null)
      return toast('Hace falta el precio en vivo para crear el aviso. Espera a que se conecte.');
    const r = useAlerts.getState().add(market, label, price, last);
    if (r === 'same') return toast('La línea está justo en el precio de ahora: muévela un poco antes.');
    if (r === 'full') return toast('Has llegado al máximo de 20 avisos: borra alguno antes.');
    toast(
      `Te avisaremos si ${price > last ? 'sube' : 'baja'} hasta ${formatPrice(price, precision)} (con la app abierta).`,
      undefined,
      6000,
    );
  }

  const help = useHelp();
  // Por encima de los avisos flotantes (toast), que salen abajo: si no, taparían los botones.
  const bar = 'pointer-events-auto rounded-2xl border border-border bg-surface/95 p-1.5 shadow-lg backdrop-blur sm:p-2';
  const btn =
    'flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text sm:min-h-9 sm:px-3';

  if (!active) return null;
  const count = lines.length + trends.length;
  if (mode) {
    const moving = mode === 'move' ? (selT ? 'trend' : 'h') : null;
    const isTrend = moving ? moving === 'trend' : kind === 'trend';
    const entry = isTrend ? 'linea-tendencia' : 'techo-suelo';
    const text =
      moving === 'trend'
        ? `Toca el gráfico donde quieras llevar el ${point === 'a' ? 'inicio' : 'final'} de la línea.`
        : moving
          ? 'Toca el gráfico donde quieras llevar la línea.'
          : !isTrend
            ? 'Toca el gráfico a la altura del precio que quieras marcar.'
            : draft
              ? 'Punto 1 puesto. Ahora toca el segundo punto, en otra vela.'
              : 'Toca el primer punto de tu línea (por ejemplo, un mínimo).';
    // Inclinadas que no se ven (empiezan antes de lo cargado): cuentan para el tope, así que se dice.
    const hidden = mode === 'place' ? (ctrl?.trendsHidden(trends) ?? 0) : 0;
    const seg = (k: 'h' | 'trend', label: string) => (
      <button
        type="button"
        aria-pressed={kind === k}
        onClick={() => useDrawUi.getState().setKind(k)}
        className={`min-h-11 rounded-lg px-3 text-sm font-medium sm:min-h-8 ${kind === k ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text'}`}
      >
        {label}
      </button>
    );
    const ui = () => useDrawUi.getState();
    const extra = draft ? (
      <button type="button" onClick={() => ui().setDraft(null)} className={`${btn} ml-auto`}>
        Quitar punto
      </button>
    ) : mode === 'place' && count ? (
      <button type="button" onClick={clearAll} className={`${btn} ml-auto`}>
        Quitar todas ({count})
      </button>
    ) : null;
    return (
      <div className="pointer-events-none absolute inset-x-2 bottom-20 z-20 flex flex-col items-center gap-1">
        <div role="toolbar" aria-label="Líneas" className={`${bar} w-full max-w-xl`}>
          <div className="flex items-start">
            <p aria-live="polite" className="min-w-0 flex-1 px-2 pt-1 text-sm sm:pt-0.5">
              {text}
              {hidden ? (
                <span className="block text-muted">
                  {hidden === 1 ? 'Una línea inclinada no se ve' : `${hidden} líneas inclinadas no se ven`}: empieza
                  {hidden === 1 ? '' : 'n'} antes de las velas cargadas (desplaza el gráfico a la izquierda).
                </span>
              ) : null}
            </p>
            <span className="grid shrink-0 place-items-center">
              <HelpButton {...help} entry={entry} />
            </span>
            <button
              type="button"
              onClick={() => ui().setMode(null)}
              aria-label="Cancelar"
              title="Cancelar (Esc)"
              className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text sm:size-9"
            >
              ✕
            </button>
          </div>
          {mode === 'place' || extra ? (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {mode === 'place' ? (
                <div role="group" aria-label="Clase de línea" className="flex rounded-xl bg-surface-2 p-0.5">
                  {seg('h', 'Horizontal')}
                  {seg('trend', 'Inclinada')}
                </div>
              ) : null}
              {extra}
            </div>
          ) : null}
        </div>
        <HelpText {...help} entry={entry} className="pointer-events-auto w-full max-w-xl shadow-lg" />
      </div>
    );
  }

  if (selT)
    return <TrendBar line={selT} ctrl={ctrl} last={last} live={live} precision={precision} onRemove={removeTrend} />;

  if (!sel) return null;
  const side = last !== null ? lineSide(sel.price, last) : null;
  const pct = last !== null && live ? distancePct(sel.price, last) : null;
  const { off, low } = ctrl?.userLinePlace(sel.price) ?? { off: null, low: false };
  const hasAlert = alertPrices.some((a) => Math.abs(a - sel.price) <= Math.abs(sel.price) * 1e-9);

  return (
    // Arriba si la línea está en la mitad de abajo (o fuera, por abajo): así se ve mientras se mueve.
    <div
      className={`pointer-events-none absolute inset-x-2 z-20 flex justify-center ${low || off === 'down' ? 'top-14' : 'bottom-20'}`}
    >
      <div role="toolbar" aria-label="Línea elegida" className={`${bar} w-full max-w-xl`}>
        <div className="flex items-start">
          <p aria-live="polite" className="min-w-0 flex-1 px-2 pt-1 text-sm">
            <span className="font-semibold">
              {side ? SIDE_LABEL[side] : 'Línea'} · <span className="num">{formatPrice(sel.price, precision)}</span>
            </span>
            {pct !== null ? (
              <span className="text-muted">
                {' '}
                · {pct1.format(Math.abs(pct))} % {pct >= 0 ? 'por encima' : 'por debajo'} del precio actual
              </span>
            ) : null}
            {off ? (
              <span className="text-muted"> · fuera de la vista, más {off === 'up' ? 'arriba' : 'abajo'}</span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={() => useDrawUi.getState().select(null)}
            aria-label="Cerrar"
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text sm:size-9"
          >
            ✕
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => nudge(sel.id, 1)}
            aria-label="Subir la línea un poco"
            title="Subir (↑)"
            className={btn}
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => nudge(sel.id, -1)}
            aria-label="Bajar la línea un poco"
            title="Bajar (↓)"
            className={btn}
          >
            ▼
          </button>
          <button type="button" onClick={() => useDrawUi.getState().setMode('move')} className={btn}>
            Mover
          </button>
          <button
            type="button"
            onClick={() => (hasAlert ? openOverlay('alerts') : addAlert(sel.price))}
            className={btn}
          >
            {hasAlert ? 'Ver aviso' : 'Avísame aquí'}
          </button>
          <button type="button" onClick={() => removeLine(sel.id)} title="Borrar (Supr)" className={btn}>
            Borrar
          </button>
        </div>
      </div>
    </div>
  );
}

/** Barra de la línea inclinada elegida: por dónde pasa ahora, mover sus extremos, borrarla. */
function TrendBar({
  line,
  ctrl,
  last,
  live,
  precision,
  onRemove,
}: {
  line: TrendLine;
  ctrl: ChartController | null;
  last: number | null;
  live: boolean;
  precision: number;
  onRemove: (id: string) => void;
}) {
  const { now, low, loading } = ctrl?.trendInfo(line) ?? { now: null, low: false, loading: true };
  // Cuánto va el precio por encima (o por debajo) de la línea, en la última vela.
  const pct = now !== null && last !== null && live ? ((last - now) / now) * 100 : null;
  const bar = 'pointer-events-auto rounded-2xl border border-border bg-surface/95 p-1.5 shadow-lg backdrop-blur sm:p-2';
  const btn =
    'flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text sm:min-h-9 sm:px-3';
  const move = (p: 'a' | 'b') => useDrawUi.getState().moveTrendPoint(p);
  return (
    <div className={`pointer-events-none absolute inset-x-2 z-20 flex justify-center ${low ? 'top-14' : 'bottom-20'}`}>
      <div role="toolbar" aria-label="Línea elegida" className={`${bar} w-full max-w-xl`}>
        <div className="flex items-start">
          <p aria-live="polite" className="min-w-0 flex-1 px-2 pt-1 text-sm">
            <span className="font-semibold">{TREND_LABEL[trendDir(line)]}</span>
            {now !== null ? (
              <span className="text-muted">
                {' '}
                · ahora pasa por <span className="num">{formatPrice(now, precision)}</span>
                {pct !== null
                  ? ` · el precio va un ${pct1.format(Math.abs(pct))} % ${pct >= 0 ? 'por encima' : 'por debajo'} de ella`
                  : null}
              </span>
            ) : loading ? null : (
              <span className="text-muted">
                {' '}
                · empieza antes de las velas cargadas: desplaza el gráfico a la izquierda o usa velas más grandes para
                verla.
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={() => useDrawUi.getState().select(null)}
            aria-label="Cerrar"
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text sm:size-9"
          >
            ✕
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => move('a')} className={btn}>
            Mover inicio
          </button>
          <button type="button" onClick={() => move('b')} className={btn}>
            Mover final
          </button>
          <button type="button" onClick={() => onRemove(line.id)} title="Borrar (Supr)" className={btn}>
            Borrar
          </button>
        </div>
      </div>
    </div>
  );
}
