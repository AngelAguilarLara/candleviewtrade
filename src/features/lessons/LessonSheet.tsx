import { useState } from 'react';
import { closeOverlaysThen, currentRoute, navigate, openHelp } from '../../app/router';
import { activeChart } from '../../chart/activeChart';
import { useAppStore } from '../../state/appStore';
import { glossary, whatIs } from '../../core/glossary';
import { LESSON_GROUPS, LESSONS, lessonById, lessonGroup } from '../../core/lessons';
import { useSettings } from '../../state/settingsStore';
import { Sheet } from '../../ui/Sheet';
import { CandleStrip, LessonArt } from './LessonArt';
import { practiceFor, type Practice } from '../../core/practice';
import { liveMarket, useLiveMarket } from '../../state/liveMarket';

/** Práctica disponible ahora (solo con datos al día del gráfico abierto); null = no se ofrece. */
function currentPractice(lessonId: string): { market: string; practice: Practice } | null {
  const s = liveMarket.get();
  if (!s.signals || !s.meta || s.dataAt !== null) return null;
  const market = s.kind === 'us' ? s.meta.base : `${s.meta.base}/${s.meta.quote}`;
  const practice = practiceFor(lessonId, { market, report: s.signals, precision: s.meta.precision });
  return practice ? { market, practice } : null;
}

/**
 * "Practica con el gráfico de ahora": se congela al tocar el botón (si cierra una vela a mitad de la
 * pregunta, la respuesta no cambia). Opcional, sin puntuación.
 */
function PracticeBlock({ lessonId }: { lessonId: string }) {
  // Se vuelve a evaluar cuando cambia la lectura (para ofrecerla o esconderla).
  const offer = useLiveMarket((s) =>
    s.signals && s.dataAt === null ? (currentPractice(lessonId)?.market ?? null) : null,
  );
  const [frozen, setFrozen] = useState<Practice | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  if (!frozen) {
    if (!offer) return null;
    return (
      <button
        type="button"
        onClick={() => setFrozen(currentPractice(lessonId)?.practice ?? null)}
        className="flex min-h-12 items-center gap-3 rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 text-left"
      >
        <span aria-hidden className="text-lg">
          🧪
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Practica con {offer} ahora</span>
          <span className="block text-xs text-muted">
            Una pregunta igual, con los datos reales del gráfico abierto.
          </span>
        </span>
      </button>
    );
  }
  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <legend className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">
        Práctica con datos reales
      </legend>
      <p className="font-medium leading-snug">{frozen.question}</p>
      {frozen.candles ? (
        <div className="rounded-xl bg-surface-2/60 p-2">
          <CandleStrip candles={frozen.candles.list} mark={frozen.candles.mark} />
        </div>
      ) : null}
      {frozen.options.map((o, i) => {
        const answered = picked !== null;
        const mine = picked === i;
        return (
          <button
            key={i}
            type="button"
            disabled={answered}
            onClick={() => setPicked(i)}
            aria-pressed={mine}
            className={`min-h-11 rounded-xl border px-3 py-2 text-left leading-snug ${
              answered && o.correct
                ? 'border-up bg-up/10'
                : mine
                  ? 'border-down bg-down/10'
                  : 'border-border hover:bg-surface-2'
            } disabled:cursor-default`}
          >
            {answered && o.correct ? <span className="font-semibold text-up">✓ </span> : null}
            {answered && mine && !o.correct ? <span className="font-semibold text-down">✗ </span> : null}
            {o.label}
          </button>
        );
      })}
      {picked !== null ? (
        <>
          <p className="leading-relaxed" aria-live="polite">
            {frozen.options[picked].correct ? '¡Correcto! ' : 'No es esa. '}
            {frozen.explain}
          </p>
          <p className="text-xs text-muted">Esto describe lo que ya pasó; no dice lo que pasará.</p>
          {frozen.focus ? <SeeOnChart focus={frozen.focus} /> : null}
        </>
      ) : null}
    </fieldset>
  );
}

/** Tipos de gráfico en los que no se ve la forma real de la vela. */
const NO_SHAPES = new Set(['heikin', 'line', 'area']);

/**
 * «Ver en el gráfico»: cierra la lección (y Ajustes) y lleva al gráfico con la vela encuadrada y marcada.
 * Con Heikin-Ashi, línea o área la forma no se ve: se pasa a velas normales (se dice en el botón).
 */
function SeeOnChart({ focus }: { focus: { time: number; label: string } }) {
  const chartType = useSettings((s) => s.chartType);
  const setChartType = useSettings((s) => s.setChartType);
  const change = NO_SHAPES.has(chartType);
  return (
    <button
      type="button"
      onClick={() => {
        const ctrl = activeChart();
        if (!ctrl) return;
        if (change) setChartType('candles');
        ctrl.focusCandle(focus.time, focus.label);
        // Se cierran la lección (y Ajustes si estaba debajo) con "atrás", sin dejar entradas viejas; si
        // debajo no está el gráfico (pestaña Ajustes del móvil), se cambia a él como al tocar su pestaña.
        closeOverlaysThen(() => {
          if (currentRoute()?.view === 'chart') return;
          const { exchange, symbol, timeframe } = useAppStore.getState();
          navigate({ view: 'chart', exchange, symbol, tf: timeframe }, { replace: true });
        });
      }}
      className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 font-medium"
    >
      <span aria-hidden>📍</span>
      {change ? 'Verla en el gráfico (con velas normales)' : 'Verla en el gráfico'}
    </button>
  );
}

/** Una micro-lección: 3 pasos y una pregunta, con la explicación de cada respuesta. */
export function LessonSheet({ id, onClose }: { id: string; onClose: () => void }) {
  // La siguiente lección se abre en la misma hoja (sin volver a la lista).
  const [currentId, setCurrentId] = useState(id);
  const lesson = lessonById(currentId);
  const markDone = useSettings((s) => s.markLessonDone);
  const done = useSettings((s) => s.lessonsDone);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (!lesson) return null;

  const total = lesson.steps.length;
  const onQuiz = step >= total;
  const s = lesson.steps[Math.min(step, total - 1)];
  // Siguiente: primero del mismo grupo (de «Leer velas» no se salta a «Temporalidad»), luego cualquiera.
  const pending = LESSONS.filter((l) => l.id !== lesson.id && !done.includes(l.id));
  const next = pending.find((l) => lessonGroup(l) === lessonGroup(lesson)) ?? pending[0];

  return (
    <Sheet title={lesson.title} onClose={onClose}>
      {/* key: al pasar de paso, el lector de pantalla empieza a leer desde el título del paso. */}
      <div key={`${lesson.id}-${step}`} className="flex flex-col gap-3 px-4 pt-1 pb-4 text-sm">
        <div
          className="flex items-center gap-1.5"
          aria-label={onQuiz ? 'Pregunta final' : `Paso ${step + 1} de ${total}`}
        >
          {Array.from({ length: total + 1 }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-surface-2'}`}
              aria-hidden
            />
          ))}
        </div>

        {!onQuiz ? (
          <>
            {s.art ? (
              <div className="rounded-xl bg-surface-2/60 p-2">
                <LessonArt art={s.art} />
              </div>
            ) : null}
            <h3 className="text-base font-semibold">{s.title}</h3>
            <p className="leading-relaxed">{s.text}</p>
            {s.glossary ? (
              <button
                type="button"
                onClick={() => openHelp(s.glossary!)}
                className="min-h-10 self-start text-sm font-medium text-accent hover:underline"
              >
                Saber más: {whatIs(glossary(s.glossary).term)}
              </button>
            ) : null}
          </>
        ) : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-base font-semibold">{lesson.quiz.question}</legend>
            {lesson.quiz.options.map((o, i) => {
              const answered = picked !== null;
              const mine = picked === i;
              const show = answered && (mine || o.correct);
              return (
                <div key={i} className="flex flex-col">
                  <button
                    type="button"
                    disabled={answered}
                    onClick={() => setPicked(i)}
                    aria-pressed={mine}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-left leading-snug ${
                      answered && o.correct
                        ? 'border-up bg-up/10'
                        : mine
                          ? 'border-down bg-down/10'
                          : 'border-border hover:bg-surface-2'
                    } disabled:cursor-default`}
                  >
                    {answered && o.correct ? <span className="font-semibold text-up">✓ </span> : null}
                    {answered && mine && !o.correct ? <span className="font-semibold text-down">✗ </span> : null}
                    {o.text}
                  </button>
                  {show ? <p className="mt-1 px-1 text-xs leading-relaxed text-muted">{o.why}</p> : null}
                </div>
              );
            })}
            <p className="sr-only" aria-live="polite">
              {picked === null
                ? ''
                : lesson.quiz.options[picked].correct
                  ? '¡Correcto!'
                  : 'No es esa. Se marca la buena con su explicación.'}
            </p>
          </fieldset>
        )}

        {onQuiz && picked !== null ? <PracticeBlock key={lesson.id} lessonId={lesson.id} /> : null}

        <div className="mt-1 flex gap-2">
          {step > 0 && !(onQuiz && picked !== null) ? (
            <button
              type="button"
              onClick={() => setStep((x) => x - 1)}
              className="min-h-11 rounded-xl border border-border px-4 font-medium"
            >
              Atrás
            </button>
          ) : null}
          {!onQuiz ? (
            <button
              type="button"
              onClick={() => setStep((x) => x + 1)}
              className="min-h-11 flex-1 rounded-xl bg-accent-solid px-4 font-medium text-white"
            >
              {step === total - 1 ? 'Ir a la pregunta' : 'Siguiente'}
            </button>
          ) : picked !== null ? (
            <>
              <button
                type="button"
                onClick={() => {
                  markDone(lesson.id);
                  onClose();
                }}
                className="min-h-11 flex-1 rounded-xl border border-border px-4 font-medium"
              >
                Terminar
              </button>
              {next ? (
                <button
                  type="button"
                  onClick={() => {
                    markDone(lesson.id);
                    setCurrentId(next.id);
                    setStep(0);
                    setPicked(null);
                  }}
                  className="min-h-11 min-w-0 flex-1 rounded-xl bg-accent-solid px-4 py-1.5 text-white"
                >
                  <span className="block font-medium">Siguiente lección</span>
                  <span className="block truncate text-xs opacity-90">{next.title}</span>
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

/** Lista de lecciones para Ajustes › Aprende, por grupos («Lo básico», «Leer velas»). */
export function LessonList({ onOpen }: { onOpen: (id: string) => void }) {
  const done = useSettings((s) => s.lessonsDone);
  return (
    <div className="flex flex-col gap-4">
      {LESSON_GROUPS.map((g) => {
        const lessons = LESSONS.filter((l) => lessonGroup(l) === g.id);
        const n = lessons.filter((l) => done.includes(l.id)).length;
        return (
          <section key={g.id} aria-labelledby={`lessons-${g.id}`} className="flex flex-col gap-1.5">
            <div>
              <h4 id={`lessons-${g.id}`} className="text-sm font-semibold">
                {g.title}{' '}
                <span className="font-normal text-muted">
                  · {n} de {lessons.length} hechas
                </span>
              </h4>
              <p className="text-xs text-muted">{g.summary}</p>
            </div>
            <ul className="flex flex-col gap-1.5">
              {lessons.map((l, i) => {
                const ok = done.includes(l.id);
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(l.id)}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-border px-3 py-2 text-left hover:bg-surface-2"
                    >
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${ok ? 'bg-up/15 text-up' : 'bg-surface-2 text-muted'}`}
                        aria-hidden
                      >
                        {ok ? '✓' : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{l.title}</span>
                        <span className="block text-xs text-muted">{l.summary}</span>
                      </span>
                      <span className="sr-only">{ok ? '(hecha)' : '(2 minutos)'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
