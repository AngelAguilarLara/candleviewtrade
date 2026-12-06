import { useEffect, useState } from 'react';
import { BANKS, banksRunningOut, formatEventWhen, upcomingEvents, VERIFIED_AT, type BankId } from '../../core/centralBanks';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';

/**
 * "Próximos anuncios" en "Lectura y datos": cuándo deciden los tipos de interés la Fed y el BCE.
 * Solo describe (requisito "Público" e investigación de noticias): sin cuenta atrás, sin previsiones,
 * sin consenso. Se oculta sola cuando no quedan fechas.
 */

const WHAT: Record<BankId, string> = {
  fed: 'Decide los tipos de interés del dólar',
  ecb: 'Decide los tipos de interés del euro',
};

const verified = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${VERIFIED_AT}T12:00:00Z`))
  .replace('.', '');

/** La hora de ahora, renovada cada minuto (el "mañana" pasa a "hoy" sin recargar). */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

let warned = false;

export function EventsSection() {
  const now = useNow();
  const bankHelp = useHelp();
  const ratesHelp = useHelp();
  const events = upcomingEvents(now);

  // Recordatorio para quien mantiene la app: la lista de fechas se acaba (no rompe nada, solo avisa).
  useEffect(() => {
    if (!import.meta.env.DEV || warned) return;
    const out = banksRunningOut();
    if (out.length) {
      warned = true;
      console.warn(`[eventos] Quedan menos de 60 días de fechas para: ${out.join(', ')}. Renovar src/core/centralBanks.ts.`);
    }
  }, []);

  if (!events.length) return null;

  return (
    <section aria-label="Próximos anuncios de los bancos centrales">
      <div className="mb-2 flex items-center gap-1">
        <h4 className="text-[11px] font-semibold tracking-wider text-muted uppercase">Próximos anuncios</h4>
        <HelpButton {...bankHelp} entry="banco-central" />
      </div>
      <HelpText {...bankHelp} entry="banco-central" className="mb-2" />

      <ul className="flex flex-col gap-2">
        {events.map(({ bank, at }) => (
          <li key={bank.id} className="rounded-xl border border-border px-3 py-2.5">
            <p className="text-sm font-medium">{bank.name}</p>
            <p className="mt-0.5 text-xs text-muted">{WHAT[bank.id]}</p>
            <p className="mt-1 text-sm">
              <time dateTime={new Date(at).toISOString()}>{formatEventWhen(at, now)}</time>
              <span className="text-xs text-muted"> (tu hora)</span>
            </p>
          </li>
        ))}
      </ul>

      <p className="mt-2 flex flex-wrap items-center gap-x-1 text-xs leading-relaxed text-muted">
        <span>
          Ese día se anuncian los tipos de interés: el precio suele moverse más de lo normal, y nadie sabe hacia dónde.
        </span>
        <HelpButton {...ratesHelp} entry="tipos-interes" />
      </p>
      <HelpText {...ratesHelp} entry="tipos-interes" className="mt-1" />
      <p className="mt-2 text-xs text-muted">
        Fechas de las webs oficiales (
        <a
          href={eventsSource('fed')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Calendario oficial de la Fed (se abre en otra pestaña)"
          className="underline"
        >
          Fed
        </a>
        ,{' '}
        <a
          href={eventsSource('ecb')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Calendario oficial del BCE (se abre en otra pestaña)"
          className="underline"
        >
          BCE
        </a>
        ), comprobadas el {verified}. Pueden cambiar; la hora es la habitual.
      </p>
    </section>
  );
}

function eventsSource(id: BankId): string {
  return BANKS.find((b) => b.id === id)!.source;
}
