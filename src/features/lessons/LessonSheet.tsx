import { useState } from 'react';
import { openHelp } from '../../app/router';
import { glossary, whatIs } from '../../core/glossary';
import { LESSONS, lessonById } from '../../core/lessons';
import { useSettings } from '../../state/settingsStore';
import { Sheet } from '../../ui/Sheet';
import { LessonArt } from './LessonArt';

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
  const next = LESSONS.find((l) => l.id !== lesson.id && !done.includes(l.id));

  return (
    <Sheet title={lesson.title} onClose={onClose}>
      {/* key: al pasar de paso, el lector de pantalla empieza a leer desde el título del paso. */}
      <div key={`${lesson.id}-${step}`} className="flex flex-col gap-3 px-4 pt-1 pb-4 text-sm">
        <div className="flex items-center gap-1.5" aria-label={onQuiz ? 'Pregunta final' : `Paso ${step + 1} de ${total}`}>
          {Array.from({ length: total + 1 }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-surface-2'}`} aria-hidden />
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
              <button type="button" onClick={() => openHelp(s.glossary!)} className="min-h-10 self-start text-sm font-medium text-accent hover:underline">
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
              {picked === null ? '' : lesson.quiz.options[picked].correct ? '¡Correcto!' : 'No es esa. Se marca la buena con su explicación.'}
            </p>
          </fieldset>
        )}

        <div className="mt-1 flex gap-2">
          {step > 0 && !(onQuiz && picked !== null) ? (
            <button type="button" onClick={() => setStep((x) => x - 1)} className="min-h-11 rounded-xl border border-border px-4 font-medium">
              Atrás
            </button>
          ) : null}
          {!onQuiz ? (
            <button type="button" onClick={() => setStep((x) => x + 1)} className="min-h-11 flex-1 rounded-xl bg-accent-solid px-4 font-medium text-white">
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

/** Lista de lecciones para Ajustes › Aprende. */
export function LessonList({ onOpen }: { onOpen: (id: string) => void }) {
  const done = useSettings((s) => s.lessonsDone);
  return (
    <ul className="flex flex-col gap-1.5">
      {LESSONS.map((l, i) => {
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
  );
}
