import { useId, useState } from 'react';
import { distance, parseUserPrice, type PriceAlert } from '../../core/alerts';
import { formatDataTime } from '../../core/format/date';
import { formatPercent, formatPriceCompact } from '../../core/format/price';
import { useAlerts } from '../../state/alertsStore';
import { useLiveMarket } from '../../state/liveMarket';
import { marketId } from '../../state/watchlistStore';
import { Sheet } from '../../ui/Sheet';
import { alertText } from './AlertWatcher';

const QUICK = [-0.05, -0.02, 0.02, 0.05];

/**
 * Avisos de precio: "avísame cuando llegue a X". Funciona con la app abierta (también en segundo plano en el
 * mismo dispositivo); no hay servidor que avise con la app cerrada, y se dice claramente.
 */
export function AlertsSheet({
  exchange,
  symbol,
  onClose,
  onOpen,
}: {
  exchange: string;
  symbol: string;
  onClose: () => void;
  onOpen: (market: string) => void;
}) {
  const market = marketId(exchange, symbol);
  const meta = useLiveMarket((s) => (s.meta && s.meta.symbol === symbol ? s.meta : null));
  // Igual que la cabecera: acciones por su código; cripto y divisas, el par.
  const label = exchange === 'US' ? symbol : meta ? `${meta.base}/${meta.quote}` : symbol;
  const precision = meta?.precision ?? (exchange === 'FX' ? 5 : 2);
  const alerts = useAlerts((s) => s.alerts);
  const fired = useAlerts((s) => s.fired);
  const add = useAlerts((s) => s.add);
  const remove = useAlerts((s) => s.remove);
  const clearFired = useAlerts((s) => s.clearFired);
  const last = useLiveMarket((s) => s.last);
  const live = useLiveMarket((s) => s.dataAt === null && (s.status === 'live' || s.status === 'delayed'));
  const price = live && last ? last.close : null;
  const crypto = exchange === 'BINANCE';

  const [raw, setRaw] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const inputId = useId();
  const fmt = (n: number) => formatPriceCompact(n, precision);
  const target = parseUserPrice(raw);
  const preview =
    target !== null && price !== null && target !== price
      ? `Te avisaremos si ${target > price ? 'sube' : 'baja'} hasta ${fmt(target)} (${formatPercent(target / price - 1)} desde ahora).`
      : null;

  function create() {
    if (price === null) return setMsg('Hace falta el precio en vivo para crear el aviso. Espera a que se conecte.');
    if (target === null) return setMsg('Escribe un precio, por ejemplo 50.000 o 0,25.');
    const r = add(market, label, target, price);
    if (r === 'same') return setMsg('Ese es justo el precio de ahora: elige uno por encima o por debajo.');
    if (r === 'full') return setMsg('Has llegado al máximo de 20 avisos: borra alguno antes.');
    setRaw('');
    setMsg(`Aviso creado: ${label} a ${fmt(target)}.`);
  }

  const mine = alerts.filter((a) => a.market === market);
  const others = alerts.filter((a) => a.market !== market);
  const canAskNotifications = typeof Notification !== 'undefined' && Notification.permission === 'default';

  return (
    <Sheet title="Avisos de precio" onClose={onClose}>
      <div className="flex flex-col gap-4 px-4 pt-1 pb-4 text-sm">
        <p className="leading-relaxed text-muted">
          Te avisamos cuando <strong className="text-text">{label}</strong> llegue al precio que pongas.{' '}
          <strong className="text-text">Solo con la app abierta</strong> (o en segundo plano en este mismo aparato): si la cierras, no
          puede avisarte.
          {crypto ? '' : ' En acciones y divisas, además, solo mientras tengas este gráfico abierto.'}
        </p>

        <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <p className="text-muted">
            Ahora: <span className="num font-semibold text-text">{price !== null ? fmt(price) : 'esperando el precio…'}</span>
          </p>
          <label htmlFor={inputId} className="font-medium">
            Avísame cuando llegue a
          </label>
          <div className="flex gap-2">
            <input
              id={inputId}
              inputMode="decimal"
              autoComplete="off"
              value={raw}
              onChange={(e) => {
                setRaw(e.target.value);
                setMsg(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') create();
              }}
              placeholder={price !== null ? fmt(price) : 'Precio'}
              className="num min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-base"
            />
            <button type="button" onClick={create} className="min-h-11 shrink-0 rounded-xl bg-accent-solid px-4 font-medium text-white">
              Crear aviso
            </button>
          </div>
          {price !== null ? (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Atajos">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setRaw(fmt(price * (1 + q)));
                    setMsg(null);
                  }}
                  className="num min-h-10 rounded-lg bg-surface-2 px-3 text-sm text-muted hover:text-text"
                >
                  {q > 0 ? '+' : '−'}
                  {Math.abs(q * 100)} %
                </button>
              ))}
            </div>
          ) : null}
          <p className="min-h-5 text-xs text-muted" aria-live="polite">
            {msg ?? preview ?? ''}
          </p>
        </div>

        {canAskNotifications ? (
          <button
            type="button"
            onClick={() => void Notification.requestPermission().then(() => setMsg(null))}
            className="min-h-11 rounded-xl border border-border px-3 text-left font-medium hover:bg-surface-2"
          >
            Avisarme también con una notificación cuando la app esté en segundo plano
          </button>
        ) : null}

        <AlertList title={`En ${label}`} alerts={mine} price={price} fmt={fmt} onRemove={remove} />
        <AlertList title="En otros mercados" alerts={others} price={null} fmt={(n) => formatPriceCompact(n, 8)} onRemove={remove} onOpen={onOpen} />

        {fired.length ? (
          <section className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Ya saltaron</h3>
              <button type="button" onClick={clearFired} className="min-h-10 px-2 text-xs font-medium text-accent">
                Borrar
              </button>
            </div>
            <ul className="flex flex-col gap-1 text-xs text-muted">
              {fired.map((f) => (
                <li key={f.id}>
                  {alertText(f)} · {formatDataTime(f.firedAt)}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="text-xs leading-relaxed text-muted">
          Un aviso solo te dice que el precio ha llegado a una cifra: no es una señal de compra ni de venta.
        </p>
      </div>
    </Sheet>
  );
}

function AlertList({
  title,
  alerts,
  price,
  fmt,
  onRemove,
  onOpen,
}: {
  title: string;
  alerts: PriceAlert[];
  price: number | null;
  fmt: (n: number) => string;
  onRemove: (id: string) => void;
  onOpen?: (market: string) => void;
}) {
  if (!alerts.length) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      <ul className="flex flex-col">
        {alerts.map((a) => {
          const what = `${a.direction === 'up' ? 'Si sube a' : 'Si baja a'} ${fmt(a.target)}`;
          return (
            <li key={a.id} className="flex min-h-11 items-center gap-2 border-b border-border/60 last:border-0">
              <span aria-hidden className={a.direction === 'up' ? 'text-up' : 'text-down'}>
                {a.direction === 'up' ? '▲' : '▼'}
              </span>
              {onOpen ? (
                <button type="button" onClick={() => onOpen(a.market)} className="min-h-11 flex-1 text-left hover:underline">
                  <span className="font-medium">{a.label}</span> · <span className="num">{what.toLowerCase()}</span>
                </button>
              ) : (
                <span className="num flex-1">
                  {what}
                  {price !== null ? <span className="text-muted"> · falta {formatPercent(distance(a, price))}</span> : null}
                </span>
              )}
              <button
                type="button"
                onClick={() => onRemove(a.id)}
                aria-label={`Borrar el aviso de ${a.label}: ${what.toLowerCase()}`}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:text-down"
              >
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
