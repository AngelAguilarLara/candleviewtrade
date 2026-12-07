import { glossary, whatIs } from '../../core/glossary';
import { formatCandleTime } from '../../core/format/date';
import type { Lean, Reading, SignalReport, SummaryLean } from '../../core/signals';
import { isDailyOrMore, timeframeText, type Timeframe } from '../../core/types';
import { useLiveMarket } from '../../state/liveMarket';
import { useSettings } from '../../state/settingsStore';
import { openOverlay } from '../../app/router';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';
import { MoveCard } from './MoveCard';

/**
 * "¿Qué dicen los indicadores?": lectura educativa de las velas cerradas (ver core/signals.ts).
 * Describe y explica; nunca aconseja. El aviso va siempre visible, no escondido en una ayuda.
 */


export const READING_DISCLAIMER =
  'Información educativa y genérica: no es asesoramiento ni una recomendación de inversión, y no tiene en cuenta tu situación. ' +
  'Las señales técnicas fallan a menudo e invertir puede hacerte perder dinero.';

function LeanIcon({ lean, className = 'size-4' }: { lean: Lean | SummaryLean; className?: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...p}>
      {lean === 'up' ? (
        <path d="M5 15l7-7 7 7" />
      ) : lean === 'down' ? (
        <path d="M5 9l7 7 7-7" />
      ) : lean === 'mixed' ? (
        <path d="M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3" />
      ) : (
        <path d="M5 12h14" />
      )}
    </svg>
  );
}

const leanColor = (l: Lean | SummaryLean) => (l === 'up' ? 'text-up' : l === 'down' ? 'text-down' : 'text-muted');
const LEAN_WORD: Record<Lean, string> = { up: 'Lectura al alza', down: 'Lectura a la baja', neutral: 'Neutral' };

export function MarketReading({ timeframe }: { timeframe: Timeframe }) {
  const signals = useLiveMarket((s) => s.signals);
  const status = useLiveMarket((s) => s.status);
  const dataAt = useLiveMarket((s) => s.dataAt);
  const error = useLiveMarket((s) => s.error);
  const tooNew = useLiveMarket((s) => s.readingTooNew);
  const introSeen = useSettings((s) => s.readingIntroSeen);
  const setIntroSeen = useSettings((s) => s.setReadingIntroSeen);
  const help = useHelp();

  let body: React.ReactNode;
  if (signals) body = <ReadingBody report={signals} />;
  else if (dataAt !== null)
    body = (
      <p className="text-sm text-muted">
        Se están mostrando datos guardados: la lectura aparecerá cuando lleguen datos al día.
      </p>
    );
  else if (status === 'connecting' || status === 'reconnecting') body = <div className="skeleton h-24 rounded-xl" aria-label="Cargando lectura" />;
  else if (status === 'paused')
    body = (
      <p className="text-sm text-muted">
        La lectura necesita datos al día: aparecerá cuando se reanuden las consultas (o al conectar tu clave).
      </p>
    );
  else if (error) body = <p className="text-sm text-muted">No hay datos que leer.</p>;
  else if (!tooNew) body = <p className="text-sm text-muted">Aún no hay datos que leer.</p>;
  else
    // Mercado recién listado: aún no ha cerrado ninguna vela de esta temporalidad.
    body = (
      <p className="text-sm text-muted">
        Todavía no ha terminado ninguna vela de {timeframeText(timeframe)}: este mercado es muy reciente. Prueba con una
        temporalidad más corta para ver su lectura.
      </p>
    );

  return (
    <section aria-labelledby="reading-title" className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <h3 id="reading-title" className="text-xs font-semibold tracking-wide text-muted uppercase">
          ¿Qué dicen los indicadores?
        </h3>
        <HelpButton {...help} entry="senales" />
      </div>
      <HelpText open={help.open} id={help.id} entry="senales" />

      {!introSeen ? (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed">
          <p className="mb-1 text-sm font-semibold">Cómo leer esto</p>
          <p>
            La app mira los indicadores más conocidos en las velas de {timeframeText(timeframe)} y te explica en palabras qué se suele
            interpretar de cada uno y por qué. Sirve para aprender a leer el gráfico.
          </p>
          <p className="mt-1.5">
            <strong>No predice el futuro</strong>: los estudios muestran que estas lecturas aciertan poco más que el azar en muchos
            mercados. No tiene en cuenta tu situación y esta app no gana nada con lo que hagas.
          </p>
          <button
            type="button"
            onClick={() => setIntroSeen(true)}
            className="mt-2.5 min-h-9 rounded-lg bg-accent-solid px-4 text-sm font-medium text-white"
          >
            Entendido
          </button>
        </div>
      ) : null}

      {body}

      <button
        type="button"
        onClick={() => openOverlay('lesson-tendencia')}
        className="flex min-h-10 items-center gap-1.5 self-start text-sm font-medium text-accent hover:underline"
      >
        <span aria-hidden>🎓</span> Aprende a leer esto: lecciones de 2 minutos
      </button>
      <p className="border-t border-border pt-2.5 text-xs leading-snug text-muted" role="note">
        {READING_DISCLAIMER}
      </p>
    </section>
  );
}

function ReadingBody({ report }: { report: SignalReport }) {
  const { summary } = report;
  const tf = timeframeText(report.timeframe);
  return (
    <>
      <div className="rounded-xl border border-border bg-surface-2/60 p-3">
        <p className={`flex items-start gap-2 text-sm font-semibold ${leanColor(summary.lean)}`}>
          <LeanIcon lean={summary.lean} className="mt-0.5 size-4 shrink-0" />
          <span className="text-text">{summary.title}</span>
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{summary.detail}</p>
        <p className="mt-1.5 text-xs text-muted">
          Velas de {tf} · última cerrada: {formatCandleTime(report.asOf, isDailyOrMore(report.timeframe))}
        </p>
      </div>

      {report.notes.map((n) => (
        <p key={n} className="flex gap-1.5 text-xs text-warn">
          <span aria-hidden>⚠</span>
          {n}
        </p>
      ))}

      {report.move ? <MoveCard move={report.move} timeframe={report.timeframe} /> : null}

      <ul className="flex flex-col gap-2" aria-label="Lecturas de cada indicador">
        {report.readings.map((r) => (
          <ReadingCard key={r.id} r={r} />
        ))}
      </ul>

      <Unavailable report={report} />
    </>
  );
}

/** Lecturas que no se pueden hacer, con su motivo real. */
function Unavailable({ report }: { report: SignalReport }) {
  const name = (u: SignalReport['unavailable'][number]) => u.indicator.split(' · ')[0].split(' (')[0].toLowerCase();
  const bars = report.unavailable.filter((u) => u.reason === 'bars');
  const novol = report.unavailable.filter((u) => u.reason === 'novolume');
  if (!bars.length && !novol.length) return null;
  return (
    <div className="flex flex-col gap-1 text-xs text-muted">
      {bars.length ? (
        <p>
          {bars.length === 1 ? 'Una lectura no está disponible' : `${bars.length} lecturas no están disponibles`} porque hacen falta
          más velas: {bars.map(name).join(', ')}.
        </p>
      ) : null}
      {novol.length ? <p>Sin lectura de volumen: en algunas de las últimas velas no hubo actividad.</p> : null}
    </div>
  );
}

function ReadingCard({ r }: { r: Reading }) {
  const g = glossary(r.glossary);
  return (
    <li className="rounded-xl border border-border p-3">
      <div className="flex items-start gap-2">
        <span className={`mt-0.5 shrink-0 ${leanColor(r.lean)}`}>
          <LeanIcon lean={r.lean} />
          <span className="sr-only">{LEAN_WORD[r.lean]}: </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug font-medium">{r.headline}</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted">
            <span aria-hidden className={leanColor(r.lean)}>
              {LEAN_WORD[r.lean]}
            </span>
            <span aria-hidden>·</span>
            <span>{r.indicator}</span>
            {r.value ? <span className="num font-medium text-text">{r.value}</span> : null}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed">{r.why}</p>
          <details className="group mt-1.5 text-xs">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 font-medium text-accent [&::-webkit-details-marker]:hidden">
              <span className="transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden>
                ›
              </span>
              ¿Cuándo falla? · {whatIs(g.term)}
            </summary>
            {r.caveat ? (
              <p className="mt-1 leading-relaxed">
                <span className="font-semibold">Cuándo falla: </span>
                {r.caveat}
              </p>
            ) : null}
            <p className="mt-1.5 leading-relaxed text-muted">
              <span className="font-semibold text-text">{g.term}: </span>
              {g.long}
            </p>
          </details>
        </div>
      </div>
    </li>
  );
}

