import { useLiveMarket } from '../../state/liveMarket';
import { formatClock, formatDataTime } from '../../core/format/date';

const LABEL = {
  connecting: 'Conectando…',
  live: 'En vivo',
  reconnecting: 'Reconectando…',
  offline: 'Sin conexión',
} as const;

const DOT = {
  connecting: 'bg-warn',
  live: 'bg-up pulse-dot',
  reconnecting: 'bg-warn',
  offline: 'bg-muted',
} as const;

export function StatusPill() {
  const status = useLiveMarket((s) => s.status);
  const lastUpdate = useLiveMarket((s) => s.lastUpdate);
  const dataAt = useLiveMarket((s) => s.dataAt);
  // Datos guardados (caché) → siempre su hora; sin red tras haber estado en vivo → hora del último dato.
  const time = dataAt ?? ((status === 'offline' || status === 'reconnecting') && lastUpdate ? lastUpdate : null);
  const showTime = time !== null;
  return (
    <div
      className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-muted"
      role="status"
      aria-live="polite"
    >
      <span className={`size-2 rounded-full ${DOT[status]}`} aria-hidden />
      <span>
        {LABEL[status]}
        {showTime ? <span className="num"> · datos de {dataAt !== null ? formatDataTime(time) : formatClock(time)}</span> : null}
      </span>
    </div>
  );
}
