import { useLiveMarket } from '../../state/liveMarket';
import { openHelp } from '../../app/router';
import { formatClock, formatDataTime, formatWhen } from '../../core/format/date';
import type { ConnectionStatus } from '../../core/types';

const LABEL: Record<ConnectionStatus, string> = {
  connecting: 'Conectando…',
  live: 'En vivo',
  reconnecting: 'Reconectando…',
  offline: 'Sin conexión',
  delayed: 'Actualizado',
  closed: 'Cerrado',
  paused: 'En pausa',
  unavailable: 'No disponible',
};

const DOT: Record<ConnectionStatus, string> = {
  connecting: 'bg-warn',
  live: 'bg-up pulse-dot',
  reconnecting: 'bg-warn',
  offline: 'bg-muted',
  delayed: 'bg-warn',
  closed: 'bg-muted',
  paused: 'bg-muted',
  unavailable: 'bg-muted',
};

/** Estado de los datos en palabras llanas. "En vivo" solo cuando de verdad llegan al momento. */
export function StatusPill() {
  const status = useLiveMarket((s) => s.status);
  const lastUpdate = useLiveMarket((s) => s.lastUpdate);
  const dataAt = useLiveMarket((s) => s.dataAt);
  const kind = useLiveMarket((s) => s.kind);
  const nextOpen = useLiveMarket((s) => s.nextOpen);
  const resume = useLiveMarket((s) => s.resume);

  let text: string;
  /** Versión corta para móvil (si no, se corta justo la hora). */
  let short: string | null = null;
  let title: string | undefined;
  if (status === 'closed') {
    const what = kind === 'fx' ? 'Mercado de divisas cerrado' : 'Bolsa cerrada';
    const when = nextOpen ? formatWhen(nextOpen) : null;
    text = when ? `${what} · abre ${when}` : what;
    short = when ? `Cerrado · abre ${when.replace(' a las ', ' ')}` : 'Cerrado';
    title = `${text}. Se muestra el último precio. Las horas están en tu hora local.`;
  } else if (status === 'delayed') {
    text = lastUpdate ? `Actualizado a las ${formatClock(lastUpdate)}` : 'Actualizando…';
    title = 'El precio se consulta cada cierto tiempo (plan gratuito): no es al segundo.';
  } else if (status === 'paused') {
    if (resume) {
      text = 'En pausa · toca para seguir';
      title = 'Se ha dejado de actualizar para no gastar las consultas gratuitas de hoy.';
    } else if (nextOpen) {
      text = `Sin consultas hasta ${formatWhen(nextOpen)}`;
      title = 'Se han acabado las consultas gratuitas de hoy.';
    } else {
      text = 'Sin datos';
    }
  } else {
    // Datos guardados (caché) → siempre su hora; sin red tras haber estado en vivo → hora del último dato.
    const time = dataAt ?? ((status === 'offline' || status === 'reconnecting') && lastUpdate ? lastUpdate : null);
    text = LABEL[status] + (time !== null ? ` · datos de ${dataAt !== null ? formatDataTime(time) : formatClock(time)}` : '');
  }

  // Lo que se anuncia al lector de pantalla: solo el cambio de estado, sin la hora (que cambia en cada dato
  // y haría que se repitiera sin parar).
  const announce =
    status === 'closed' || status === 'paused' ? (short ?? text) : status === 'delayed' ? 'Precio actualizado cada cierto tiempo' : LABEL[status];

  // La píldora se ve pequeña, pero la zona que se puede tocar es más alta (márgenes negativos).
  const hit = 'group -my-2 flex min-w-0 items-center py-2';
  const cls = 'flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-muted group-hover:text-text';
  const body = (
    <span className={cls}>
      <span className={`size-2 shrink-0 rounded-full ${DOT[status]}`} aria-hidden />
      {short ? (
        <>
          <span className="num truncate sm:hidden">{short}</span>
          <span className="num hidden truncate sm:inline">{text}</span>
        </>
      ) : (
        <span className="num truncate">{text}</span>
      )}
    </span>
  );
  if (status === 'paused' && resume) {
    return (
      <button type="button" onClick={resume} title={title} className={hit}>
        {body}
      </button>
    );
  }
  // Tocar la píldora explica qué significa el estado (o el horario, si el mercado está cerrado).
  const helpId = status === 'closed' ? 'horario' : status === 'delayed' ? 'retraso' : 'estado';
  // El anuncio vive en una región aparte: dentro de un botón los lectores no lo anuncian bien.
  return (
    <div className="min-w-0">
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      <button type="button" onClick={() => openHelp(helpId)} title={title} aria-label={`${text}. ¿Qué significa?`} className={hit}>
        {body}
      </button>
    </div>
  );
}
