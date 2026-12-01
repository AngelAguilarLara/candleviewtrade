import { useEffect } from 'react';
import { TIMEFRAMES, type Timeframe } from '../../core/types';

interface Props {
  value: Timeframe;
  onChange: (tf: Timeframe) => void;
}

/** Chips de temporalidad. En escritorio, teclas 1–7. */
export function TimeframeChips({ value, onChange }: Props) {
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
    <nav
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
            title={`${tf.label} (tecla ${i + 1})`}
            className={`num min-h-9 min-w-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors sm:min-h-8 ${
              active
                ? 'bg-accent text-white shadow-sm'
                : 'bg-surface text-muted hover:bg-surface-2 hover:text-text'
            }`}
          >
            {tf.label}
          </button>
        );
      })}
    </nav>
  );
}
