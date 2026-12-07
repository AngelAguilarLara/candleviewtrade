import { MAX_FAVORITES, useWatchlist } from '../../state/watchlistStore';
import { useToast } from '../../ui/toast';

/** Estrella de favorito (añadir/quitar de la lista). `symbol` es el id de mercado (BINANCE:BTCUSDT). */
export function StarButton({
  symbol,
  label,
  className = '',
  focusable = false,
}: {
  symbol: string;
  label: string;
  className?: string;
  /** En listas (listbox) no es tabulable ni se anuncia: la opción dice si es favorito. */
  focusable?: boolean;
}) {
  const fav = useWatchlist((s) => s.favorites.includes(symbol));
  const toggle = useWatchlist((s) => s.toggleFavorite);
  const undo = useWatchlist((s) => s.undoRemove);
  const show = useToast((s) => s.show);
  return (
    <button
      type="button"
      tabIndex={focusable ? undefined : -1}
      // Dentro de una opción de lista no puede haber otro control para el lector de pantalla: allí la opción
      // ya dice si está en favoritos (y en "Mis mercados" la tecla F lo quita).
      aria-hidden={focusable ? undefined : true}
      onPointerDown={(e) => e.stopPropagation()}
      // Oculta al lector de pantalla: que tampoco se quede con el foco al hacer clic.
      onMouseDown={focusable ? undefined : (e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        const ok = toggle(symbol);
        if (!ok) show(`Máximo ${MAX_FAVORITES} favoritos: quita alguno antes.`);
        else if (fav) show(`${label} quitado de favoritos`, { label: 'Deshacer', run: undo });
      }}
      aria-pressed={fav}
      aria-label={fav ? `Quitar ${label} de favoritos` : `Añadir ${label} a favoritos`}
      title={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      className={`grid size-11 shrink-0 place-items-center rounded-lg md:size-9 ${
        fav ? 'text-warn' : 'text-muted hover:text-text'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
        <path
          strokeLinejoin="round"
          d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"
        />
      </svg>
    </button>
  );
}
