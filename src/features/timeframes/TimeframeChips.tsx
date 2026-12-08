import { useEffect, useRef } from 'react';
import { TIMEFRAMES, type Timeframe } from '../../core/types';
import { activeChart } from '../../chart/activeChart';
import type { ChartView } from '../../chart/chartController';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';
import { useToast } from '../../ui/toast';

interface Props {
  value: Timeframe;
  onChange: (tf: Timeframe) => void;
}

/**
 * Periodos: encuadran el gráfico y eligen solos el tamaño de vela que se lee bien en ese tramo
 * (un mes en velas de 1 minuto serían 43.200 velas).
 */
const VIEWS: {
  view: ChartView;
  tf: Timeframe;
  label: string;
  short: string;
  long: string;
  note: string;
}[] = [
  {
    view: 'month',
    tf: '1d',
    label: 'Último mes',
    short: 'Mes',
    long: 'Ver el último mes (velas de 1 día)',
    note: 'El último mes: cada vela es 1 día',
  },
  {
    view: 'all',
    tf: '1w',
    label: 'Todo',
    short: 'Todo',
    long: 'Ver toda la historia (velas de 1 semana)',
    note: 'Toda la historia: cada vela es 1 semana',
  },
];

/** Chips de temporalidad (teclas 1–7 en escritorio) y botones de periodo. */
export function TimeframeChips({ value, onChange }: Props) {
  const help = useHelp();
  const toast = useToast((s) => s.show);
  const navRef = useRef<HTMLElement>(null);
  // En el móvil no caben todas: que la elegida quede siempre a la vista (p. ej. "1 sem" al abrir la app).
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!nav || !el) return;
    const left = el.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + el.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollLeft = left - (nav.clientWidth - el.offsetWidth) / 2;
    }
  }, [value]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < TIMEFRAMES.length) onChange(TIMEFRAMES[i].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onChange]);

  return (
    <>
      <div className="flex items-center">
        <nav
          ref={navRef}
          aria-label="Temporalidad"
          // En móvil no caben todas: el degradado del borde indica que se puede desplazar.
          className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-2 pl-4 [mask-image:linear-gradient(to_right,black_82%,transparent)] sm:[mask-image:none]"
        >
          {TIMEFRAMES.map((tf, i) => {
            const active = tf.id === value;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => onChange(tf.id)}
                aria-pressed={active}
                // "1m" se leería "1 metro": el nombre accesible va en palabras.
                aria-label={`Velas de ${tf.long}`}
                title={`Cada vela = ${tf.long} (tecla ${i + 1})`}
                className={`num min-h-10 min-w-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors sm:min-h-9 ${
                  active
                    ? 'bg-accent-solid text-white shadow-sm'
                    : 'bg-surface text-muted hover:bg-surface-2 hover:text-text'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
          <span className="grid shrink-0 place-items-center pr-2">
            <HelpButton {...help} entry="temporalidad" />
          </span>
        </nav>
        {/* Fuera de la fila que se desplaza: en el móvil quedarían escondidos tras las chips. */}
        <div role="group" aria-label="Periodo" className="flex shrink-0 gap-1 border-l border-border py-2 pr-2 pl-2 sm:gap-1.5 sm:pr-4">
          {VIEWS.map((v) => (
            <button
              key={v.view}
              type="button"
              onClick={() => {
                // Primero el encuadre (lo guarda el gráfico) y luego la temporalidad: así se aplica en cuanto llega.
                activeChart()?.requestView(v.view, v.tf);
                onChange(v.tf);
                // Sin esto se encendería solo la chip "1D"/"1 sem" y no se entendería el cambio de vela.
                toast(v.note, undefined, 3500);
              }}
              aria-label={v.long}
              title={v.long}
              className="min-h-10 shrink-0 rounded-lg border border-border px-2.5 text-sm sm:px-3 font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface-2 hover:text-text sm:min-h-9"
            >
              <span className="sm:hidden">{v.short}</span>
              <span className="hidden sm:inline">{v.label}</span>
            </button>
          ))}
        </div>
      </div>
      <HelpText {...help} entry="temporalidad" className="mx-4 mb-2" />
    </>
  );
}
