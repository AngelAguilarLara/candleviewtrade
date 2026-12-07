import { useEffect, useRef } from 'react';
import { TIMEFRAMES, type Timeframe } from '../../core/types';
import { HelpButton, HelpText, useHelp } from '../../ui/Help';

interface Props {
  value: Timeframe;
  onChange: (tf: Timeframe) => void;
}

/** Chips de temporalidad. En escritorio, teclas 1–7. */
export function TimeframeChips({ value, onChange }: Props) {
  const help = useHelp();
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
    <nav
      ref={navRef}
      aria-label="Temporalidad"
      // En móvil no caben todas: el degradado del borde indica que se puede desplazar.
      className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 py-2 [mask-image:linear-gradient(to_right,black_82%,transparent)] sm:[mask-image:none]"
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
    <HelpText {...help} entry="temporalidad" className="mx-4 mb-2" />
    </>
  );
}
