/** Interruptor de encendido/apagado (Ajustes, hoja de indicadores). */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-surface-2 ring-1 ring-border'}`}
    >
      <span
        className={`absolute top-0.5 left-0 size-6 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${checked ? 'translate-x-5.5' : 'translate-x-0.5'}`}
        aria-hidden
      />
    </button>
  );
}
