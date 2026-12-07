import { useCallback, useEffect, useState } from 'react';
import { formatClock } from '../../core/format/date';
import { formatPercent, formatPriceCompact } from '../../core/format/price';
import { heatmapTiles, heatSummary, type HeatLevel, type HeatTile } from '../../core/heatmap';
import { cryptoName } from '../../core/marketNames';
import { loadAllTickers } from '../../data/markets';
import { Sheet } from '../../ui/Sheet';
import { useSettings } from '../../state/settingsStore';
import { COLOR_WORDS } from '../help/WelcomeCard';

/** Fondo según cuánto ha subido o bajado (nombres de clase enteros para que Tailwind los genere). */
const BG: Record<HeatLevel, string> = {
  [-3]: 'bg-down/50',
  [-2]: 'bg-down/30',
  [-1]: 'bg-down/15',
  0: 'bg-surface-2',
  1: 'bg-up/15',
  2: 'bg-up/30',
  3: 'bg-up/50',
};

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; tiles: HeatTile[]; at: number };

/**
 * Mapa del día (cripto): de un vistazo, qué se mueve hoy. Las 30 monedas con más actividad, coloreadas por su
 * cambio en 24 h. Tocar una abre su gráfico. Describe; no recomienda nada.
 */
export function HeatmapSheet({ onSelect, onClose }: { onSelect: (id: string) => void; onClose: () => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  // Los colores de la paleta elegida (con las de daltonismo no son verde y rojo).
  const [upWord, downWord] = COLOR_WORDS[useSettings((st) => st.palette)];

  const load = useCallback(() => {
    setState({ kind: 'loading' });
    loadAllTickers()
      .then((map) => setState({ kind: 'ok', tiles: heatmapTiles(map), at: Date.now() }))
      .catch(() => setState({ kind: 'error' }));
  }, []);
  useEffect(load, [load]);

  return (
    <Sheet title="Mapa del día · cripto" onClose={onClose}>
      <div className="flex flex-col gap-3 px-4 pt-1 pb-4">
        <p className="text-sm leading-relaxed text-muted">
          Las 30 criptomonedas con más actividad en las últimas 24 horas. El color dice cuánto han subido{' '}
          <span className="text-up">({upWord.toLowerCase()})</span> o bajado <span className="text-down">({downWord === 'roja' ? 'rojo' : downWord})</span>: cuanto más intenso, más se han
          movido. Toca una para ver su gráfico.
        </p>
        {state.kind === 'loading' ? (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" aria-label="Cargando el mapa">
            {Array.from({ length: 15 }, (_, i) => (
              <div key={i} className="skeleton h-[72px] rounded-lg" />
            ))}
          </div>
        ) : state.kind === 'error' ? (
          <div className="rounded-xl border border-border p-4 text-sm">
            <p>No se ha podido cargar el mapa. Comprueba la conexión.</p>
            <button type="button" onClick={load} className="mt-2 min-h-10 rounded-xl bg-accent-solid px-4 text-sm font-medium text-white">
              Reintentar
            </button>
          </div>
        ) : (
          <Tiles tiles={state.tiles} at={state.at} onSelect={onSelect} />
        )}
      </div>
    </Sheet>
  );
}

function Tiles({ tiles, at, onSelect }: { tiles: HeatTile[]; at: number; onSelect: (id: string) => void }) {
  const { up, down, flat } = heatSummary(tiles);
  return (
    <>
      <p className="text-sm font-medium">
        {up} suben, {down} bajan{flat ? ` y ${flat} casi no se mueven` : ''}.
      </p>
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" aria-label="Criptomonedas por actividad">
        {tiles.map((t) => {
          const name = cryptoName(t.base);
          const pct = formatPercent(t.pct);
          return (
            <li key={t.symbol}>
              <button
                type="button"
                onClick={() => onSelect(`BINANCE:${t.symbol}`)}
                aria-label={`${name ?? t.base}: ${t.pct >= 0 ? 'sube' : 'baja'} ${pct.replace(/^[+-]/, '')} en 24 horas. Abrir gráfico`}
                title={`${name ? `${name} · ` : ''}${formatPriceCompact(t.last, 8)} USDT`}
                className={`flex h-[72px] w-full flex-col items-center justify-center rounded-lg px-1 text-center transition-[filter] hover:brightness-110 ${BG[t.level]}`}
              >
                <span className="text-sm font-semibold">{t.base}</span>
                <span className="num text-xs font-medium">
                  <span aria-hidden>{t.pct >= 0 ? '▲' : '▼'}</span> {pct.replace(/^[+-]/, '')}
                </span>
                {name ? <span className="w-full truncate text-xs text-muted">{name}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted">
        Datos de Binance a las {formatClock(at)}. Que algo suba o baje mucho en un día no dice nada de lo que hará después: es una foto, no
        una recomendación.
      </p>
    </>
  );
}
