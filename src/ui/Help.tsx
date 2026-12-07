import { useId, useState } from 'react';
import { glossary, whatIs, type GlossaryId } from '../core/glossary';

/**
 * "¿Qué es esto?" en línea (toggletip): un "?" que despliega la explicación justo debajo, sin capas
 * encima (dentro de hojas y paneles no se apilan diálogos). Se abre al tocar, no al pasar el ratón,
 * para que funcione igual en el móvil.
 */
export function useHelp() {
  const [open, setOpen] = useState(false);
  const id = useId();
  return { open, toggle: () => setOpen((o) => !o), id };
}

/**
 * La pregunta sale del término del glosario al que apunta (no de la etiqueta visible), así el
 * artículo y el verbo concuerdan: "¿Qué son las bandas de Bollinger?", "¿Qué es el volumen?".
 */
export function HelpButton({ open, toggle, id, entry }: { open: boolean; toggle: () => void; id: string; entry: GlossaryId }) {
  const question = whatIs(glossary(entry).term);
  return (
    <button
      type="button"
      onClick={toggle}
      // Esc cierra la explicación abierta (sin cerrar la hoja o el diálogo de alrededor).
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          toggle();
        }
      }}
      aria-expanded={open}
      aria-controls={id}
      aria-label={question}
      title={question}
      // Icono pequeño, zona táctil más grande (márgenes negativos para no mover el texto).
      className={`-my-3 -mr-2 grid size-10 shrink-0 place-items-center rounded-full hover:text-text ${open ? 'text-accent' : 'text-muted'}`}
    >
      <span
        className={`grid size-[18px] place-items-center rounded-full border text-xs leading-none font-semibold ${
          open ? 'border-accent bg-accent-solid text-white' : 'border-current'
        }`}
        aria-hidden
      >
        ?
      </span>
    </button>
  );
}

export function HelpText({ open, id, entry, className = '' }: { open: boolean; id: string; entry: GlossaryId; className?: string }) {
  if (!open) return <span id={id} hidden />;
  const e = glossary(entry);
  return (
    <span id={id} className={`block rounded-lg bg-surface-2 px-3 py-2 text-xs leading-relaxed text-text ${className}`}>
      <span className="font-semibold">{e.term}. </span>
      {e.short} <span className="text-muted">{e.long}</span>
    </span>
  );
}
