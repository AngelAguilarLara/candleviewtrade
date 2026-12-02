import { closeHelp, openHelp } from '../../app/router';
import { glossary, whatIs, type GlossaryId } from '../../core/glossary';
import { INDICATORS, useSettings, type IndicatorId } from '../../state/settingsStore';
import { useLiveMarket } from '../../state/liveMarket';
import { Sheet } from '../../ui/Sheet';

/**
 * Ayuda "¿Qué es esto?" FUERA de las hojas (leyenda, cabecera, píldora, Ajustes › Aprende):
 * una capa propia del historial (`help`), apilada encima de lo que haya; "atrás" la cierra.
 * Dentro de hojas y paneles se usa el "?" en línea (`ui/Help.tsx`), que no apila diálogos.
 */

/** Indicadores del gráfico que se pueden mostrar/quitar desde su ayuda. */
const INDICATORS_OF: Partial<Record<GlossaryId, IndicatorId[]>> = {
  volumen: ['volume'],
  'media-movil': ['ema', 'sma'],
  bollinger: ['bb'],
  rsi: ['rsi'],
  macd: ['macd'],
};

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

export function HelpSheet({ id }: { id: GlossaryId }) {
  const e = glossary(id);
  const indicators = useSettings((s) => s.indicators);
  const toggle = useSettings((s) => s.toggleIndicator);
  const kind = useLiveMarket((s) => s.kind);
  // El volumen no existe en divisas: no ofrecer mostrarlo.
  const toggles = (INDICATORS_OF[id] ?? []).filter((i) => !(i === 'volume' && kind === 'fx'));

  return (
    <Sheet title={e.term} onClose={closeHelp}>
      <div className="flex flex-col gap-3 px-4 pt-1 text-[15px] leading-relaxed">
        <p>{e.short}</p>
        <p className="text-muted">{e.long}</p>
        {toggles.map((ind) => {
          const label = INDICATORS.find((x) => x.id === ind)?.short ?? ind;
          const on = indicators[ind];
          return (
            <button
              key={ind}
              type="button"
              onClick={() => toggle(ind)}
              className="min-h-11 rounded-xl border border-border px-4 text-sm font-medium hover:bg-surface-2"
            >
              {on ? `Quitar ${label} del gráfico` : `Mostrar ${label} en el gráfico`}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
