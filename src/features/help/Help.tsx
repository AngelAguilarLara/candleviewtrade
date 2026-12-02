import { useState } from 'react';
import { closeHelp, openHelp } from '../../app/router';
import { glossaryEntry, type GlossaryId } from '../../core/glossary';
import type { MarketKind } from '../../core/market';
import { useLiveMarket } from '../../state/liveMarket';
import { INDICATORS, useSettings, type IndicatorId } from '../../state/settingsStore';
import { Sheet } from '../../ui/Sheet';

/** Ids del glosario que son indicadores del gráfico (la ayuda ofrece mostrarlos/quitarlos). */
const INDICATOR_OF: Partial<Record<GlossaryId, IndicatorId>> = {
  volumen: 'volume',
  ema: 'ema',
  sma: 'sma',
  bb: 'bb',
  rsi: 'rsi',
  macd: 'macd',
};

/** El ⓘ es solo decoración: el botón es la etiqueta entera (zona táctil grande, sin botones extra). */
function InfoGlyph() {
  return (
    <svg viewBox="0 0 16 16" className="ml-1 inline size-3 shrink-0 align-[-1px] opacity-70" aria-hidden>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M8 7.2v3.6M8 5.1v.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Texto que explica qué es al tocarlo ("¿Qué es esto?"). Subrayado punteado + ⓘ.
 * La zona táctil se amplía por encima y por debajo sin mover el diseño.
 */
export function HelpLabel({
  id,
  children,
  className = '',
}: {
  id: GlossaryId;
  children: React.ReactNode;
  className?: string;
}) {
  const kind = useLiveMarket((s) => s.kind);
  const title = glossaryEntry(id, kind).title;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openHelp(id);
      }}
      aria-label={`¿Qué es ${title}?`}
      className={`relative inline-flex items-center text-left underline decoration-dotted decoration-1 underline-offset-[3px] after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] hover:text-text ${className}`}
    >
      <span>{children}</span>
      <InfoGlyph />
    </button>
  );
}

/** Hoja de ayuda (capa `help` apilable: lo de debajo sigue abierto). */
export function HelpSheet({ id, kind }: { id: GlossaryId; kind: MarketKind }) {
  const e = glossaryEntry(id, kind);
  const [more, setMore] = useState(false);
  const indicator = INDICATOR_OF[id];
  const enabled = useSettings((s) => (indicator ? s.indicators[indicator] : false));
  const toggle = useSettings((s) => s.toggleIndicator);
  // El volumen no existe en divisas: no ofrecer mostrarlo.
  const canToggle = indicator && !(indicator === 'volume' && kind === 'fx');
  const label = indicator ? INDICATORS.find((i) => i.id === indicator)?.short : null;

  return (
    <Sheet title={e.title} onClose={closeHelp}>
      <div className="flex flex-col gap-3 px-4 pt-1 text-[15px] leading-relaxed">
        <p>{e.short}</p>
        {more ? (
          <>
            <section>
              <h3 className="mb-0.5 text-xs font-semibold tracking-wide text-muted uppercase">Cómo leerlo</h3>
              <p>{e.how}</p>
            </section>
            <section className="rounded-xl border border-warn/40 bg-warn/8 px-3 py-2">
              <h3 className="mb-0.5 text-xs font-semibold tracking-wide text-warn uppercase">Ojo</h3>
              <p>{e.caveat}</p>
            </section>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setMore(true)}
            aria-expanded={false}
            className="self-start rounded-lg py-1 text-sm font-medium text-accent hover:underline"
          >
            Ver más: cómo leerlo y qué tener en cuenta
          </button>
        )}
        {canToggle ? (
          <button
            type="button"
            onClick={() => toggle(indicator)}
            className="mt-1 min-h-11 rounded-xl border border-border px-4 text-sm font-medium hover:bg-surface-2"
          >
            {enabled ? `Quitar ${label} del gráfico` : `Mostrar ${label} en el gráfico`}
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}
