import { useState } from 'react';
import { openHelp, openOverlay } from '../../app/router';
import { LessonList } from '../lessons/LessonSheet';
import { GLOSSARY_SECTIONS, glossary, searchGlossary } from '../../core/glossary';
import { useSettings } from '../../state/settingsStore';
import { useToast } from '../../ui/toast';

/**
 * Ajustes › Aprende: todo el glosario en lenguaje llano, por temas y con buscador.
 * Cada término abre su ayuda (capa apilada: "atrás" vuelve aquí).
 */
export function LearnSection() {
  const [q, setQ] = useState('');
  const setIntroSeen = useSettings((s) => s.setReadingIntroSeen);
  const setHintSeen = useSettings((s) => s.setHelpHintSeen);
  const show = useToast((s) => s.show);
  const results = q.trim() ? searchGlossary(q) : null;

  const chip = (id: Parameters<typeof glossary>[0]) => (
    <button
      key={id}
      type="button"
      onClick={() => openHelp(id)}
      className="min-h-9 rounded-full border border-border px-3 text-sm hover:bg-surface-2"
    >
      {glossary(id).term}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">Lecciones de 2 minutos</p>
      <LessonList onOpen={(id) => openOverlay(`lesson-${id}`)} />
      <p className="mt-2 text-sm font-medium">Glosario</p>
      <p className="text-sm text-muted">
        Qué es cada cosa, en palabras sencillas. En la app también puedes tocar los textos subrayados con ⓘ o los «?».
      </p>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        // Esc borra la búsqueda sin cerrar Ajustes (si está vacía, Esc cierra como siempre).
        onKeyDown={(e) => {
          if (e.key === 'Escape' && q) {
            e.preventDefault();
            e.stopPropagation();
            setQ('');
          }
        }}
        placeholder="Buscar: vela, RSI, volumen…"
        aria-label="Buscar en el glosario"
        className="min-h-11 rounded-xl border border-border bg-surface px-3 text-base outline-none placeholder:text-muted focus-visible:border-accent"
      />
      {results ? (
        results.length ? (
          <div className="flex flex-wrap gap-1.5">{results.map((e) => chip(e.id))}</div>
        ) : (
          <p className="text-sm text-muted">No hay ningún término con «{q.trim()}».</p>
        )
      ) : (
        GLOSSARY_SECTIONS.map((sec) => (
          <div key={sec.title}>
            <p className="mb-1.5 text-xs text-muted">{sec.title}</p>
            <div className="flex flex-wrap gap-1.5">{sec.ids.map(chip)}</div>
          </div>
        ))
      )}
      <button
        type="button"
        onClick={() => {
          setIntroSeen(false);
          setHintSeen(false);
          useSettings.getState().setWelcomeSeen(false);
          show('Listo: al volver al gráfico verás de nuevo la bienvenida.');
        }}
        className="min-h-10 self-start rounded-lg border border-border px-3 text-sm hover:bg-surface-2"
      >
        Volver a ver la bienvenida
      </button>
    </div>
  );
}
