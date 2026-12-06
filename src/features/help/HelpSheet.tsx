import { closeHelp } from '../../app/router';
import { glossary, type GlossaryId } from '../../core/glossary';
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
