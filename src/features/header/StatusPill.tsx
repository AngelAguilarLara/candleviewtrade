import { useLiveMarket } from '../../state/liveMarket';
import { formatClock } from '../../core/format/date';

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
  const showTime = (status === 'offline' || status === 'reconnecting') && lastUpdate;
  return (
    <div
      className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-muted"
      role="status"
      aria-live="polite"
    >
      <span className={`size-2 rounded-full ${DOT[status]}`} aria-hidden />
      <span>
        {LABEL[status]}
        {showTime ? <span className="num"> · datos de {formatClock(lastUpdate)}</span> : null}
      </span>
    </div>
  );
}
