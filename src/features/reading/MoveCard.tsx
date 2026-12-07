import { formatPercent } from '../../core/format/price';
import type { MoveContext, MoveSize } from '../../core/moveContext';
import { timeframeText, type Timeframe } from '../../core/types';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';

const VERDICT: Record<MoveSize, string> = {
  calm: 'Más tranquilo de lo habitual',
  normal: 'Un movimiento normal',
  big: 'Un movimiento grande',
  huge: 'Un movimiento muy poco habitual',
};

/** Porcentaje sin signo y en palabras: "1,20 %". */
const pctAbs = (x: number) => formatPercent(Math.abs(x)).replace(/^[+-]/, '');

/**
 * "¿Es normal este movimiento?" (requisito "Público": dar contexto a un número suelto). Solo compara tamaños con
 * las velas anteriores; no explica causas ni predice nada.
 */
export function MoveCard({ move, timeframe }: { move: MoveContext; timeframe: Timeframe }) {
  const help = useHelp();
  const { change, typical, rank, size, sample } = move;
  const dir = change > 0 ? 'subió' : change < 0 ? 'bajó' : 'no se movió';
  const beaten = Math.round(rank * 100);
  const detail =
    size === 'calm'
      ? `Se movió menos que la mayoría de las ${sample} velas anteriores.`
      : size === 'normal'
        ? `Está dentro de lo corriente: mayor que el ${beaten} % de las ${sample} velas anteriores.`
        : `Mayor que el ${beaten} % de las ${sample} velas anteriores.`;
  // Marca en una barra de "tranquilo" a "muy poco habitual" (la posición es el rango, no el tamaño).
  const pos = Math.min(98, Math.max(2, rank * 100));
  return (
    <section aria-labelledby="move-title" className="rounded-xl border border-border p-3">
      <div className="flex items-center gap-1">
        <h4 id="move-title" className="text-sm font-semibold">
          ¿Es normal este movimiento?
        </h4>
        <HelpButton {...help} entry="volatilidad" />
      </div>
      <HelpText {...help} entry="volatilidad" className="mt-1" />
      <p className="mt-1.5 text-sm leading-snug">
        <span className="font-medium">{VERDICT[size]}.</span>{' '}
        En la última vela de {timeframeText(timeframe)} el precio {dir}
        {change !== 0 ? <span className="num"> un {pctAbs(change)}</span> : null}; lo habitual en este mercado es moverse
        <span className="num"> un {pctAbs(typical)}</span> por vela.
      </p>
      <div className="mt-2.5" aria-hidden>
        <div className="relative h-1.5 rounded-full bg-gradient-to-r from-surface-2 via-accent/40 to-warn/70">
          <span
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-text"
            style={{ left: `${pos}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>Tranquilo</span>
          <span>Muy poco habitual</span>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        {detail} Solo compara tamaños: no dice por qué se movió ni si seguirá.
      </p>
    </section>
  );
}
