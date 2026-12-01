import { formatPercent, formatPriceCompact } from '../../core/format/price';
import { useBoardEntry } from '../../state/marketBoard';
import { usePriceFlash } from '../../ui/hooks';
import { Sparkline } from './Sparkline';
import { StarButton } from './StarButton';

interface Props {
  id: string;
  symbol: string;
  active: boolean;
  available: boolean;
  source: string | null;
  onSelect: () => void;
  onPrefetch?: () => void;
}

/** Fila de la watchlist: par, sparkline 24 h, precio en vivo y cambio 24 h. */
export function WatchRow({ id, symbol, active, available, source, onSelect, onPrefetch }: Props) {
  const { ticker, spark, meta } = useBoardEntry(symbol);
  const price = ticker?.last ?? null;
  const flash = usePriceFlash(price);
  const pct = ticker && ticker.open ? (ticker.last - ticker.open) / ticker.open : null;
  const up = (pct ?? 0) >= 0;
  const base = meta?.base ?? symbol.replace(/(USDT|USDC|FDUSD|BTC|EUR|ETH)$/, '');
  const quote = meta?.quote ?? symbol.slice(base.length);
  const label = `${base}/${quote}`;

  return (
    <li
      role="option"
      aria-selected={active}
      data-id={id}
      onClick={onSelect}
      onPointerDown={onPrefetch}
      className={`group relative flex min-h-[60px] cursor-pointer items-center gap-3 pr-1 pl-4 transition-colors md:min-h-11 md:pl-3 ${
        active ? 'bg-surface-2' : 'hover:bg-surface'
      }`}
    >
      {active ? <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-accent" aria-hidden /> : null}

      <div className="min-w-0 flex-1">
        <div className="truncate leading-tight font-semibold">{base}</div>
        {!available ? (
          <div className="truncate text-xs text-warn">No disponible{source ? ` en ${source}` : ''}</div>
        ) : (
          <div className="truncate text-xs text-muted">{quote}</div>
        )}
      </div>

      {available ? (
        <>
          <Sparkline values={spark} open={ticker?.open} up={up} />
          <div className="flex w-[6.5rem] shrink-0 flex-col items-end gap-0.5 md:w-24">
            {price === null ? (
              <div className="skeleton h-4 w-16 rounded" />
            ) : (
              <span key={flash.key} className={`num -mx-1 rounded px-1 text-sm font-medium ${flash.className}`}>
                {formatPriceCompact(price, meta?.precision ?? 2)}
              </span>
            )}
            {pct !== null ? (
              <span
                className={`num rounded px-1.5 text-xs font-medium ${up ? 'bg-up/12 text-up' : 'bg-down/12 text-down'}`}
                aria-label={`${formatPercent(pct)} en 24 horas`}
              >
                <span aria-hidden>{up ? '▲' : '▼'}</span> {formatPercent(pct)}
              </span>
            ) : null}
          </div>
        </>
      ) : null}

      <StarButton symbol={id} label={label} className="opacity-60 group-hover:opacity-100" />
    </li>
  );
}
