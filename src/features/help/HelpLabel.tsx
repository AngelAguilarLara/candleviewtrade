import { openHelp } from '../../app/router';
import { glossary, whatIs, type GlossaryId } from '../../core/glossary';
import type { IndicatorId } from '../../state/settingsStore';

/**
 * Etiquetas que abren la ayuda "¿Qué es esto?" (la hoja en sí, `HelpSheet.tsx`, se carga aparte
 * la primera vez que se abre).
 */

/** Entrada del glosario de cada indicador del gráfico. */
export const GLOSSARY_OF_INDICATOR: Record<IndicatorId, GlossaryId> = {
  volume: 'volumen',
  ema: 'media-movil',
  sma: 'media-movil',
  bb: 'bollinger',
  rsi: 'rsi',
  macd: 'macd',
};

/** El ⓘ solo decora: el botón es la etiqueta entera (zona táctil grande, sin botones extra). */
function InfoGlyph() {
  return (
    <svg viewBox="0 0 16 16" className="ml-1 inline size-3 shrink-0 align-[-1px] opacity-70" aria-hidden>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M8 7.2v3.6M8 5.1v.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Texto que explica qué es al tocarlo. Subrayado punteado + ⓘ; zona táctil ampliada sin mover el diseño. */
export function HelpLabel({ id, children, className = '' }: { id: GlossaryId; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openHelp(id);
      }}
      className={`relative inline-flex items-center text-left underline decoration-dotted decoration-1 underline-offset-[3px] after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] hover:text-text ${className}`}
    >
      <span>{children}</span>
      {/* El texto visible sigue siendo el nombre del botón (control por voz); la pregunta se añade oculta. */}
      <span className="sr-only">, {whatIs(glossary(id).term).toLowerCase()}</span>
      <InfoGlyph />
    </button>
  );
}
