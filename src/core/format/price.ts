const LOCALE = 'es-ES';

const nfCache = new Map<number, Intl.NumberFormat>();
function nf(decimals: number): Intl.NumberFormat {
  let f = nfCache.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: 'always',
    });
    nfCache.set(decimals, f);
  }
  return f;
}

/** Decimales a partir del tickSize de Binance ("0.01000000" → 2, "1.00000000" → 0). */
export function precisionFromTickSize(tickSize: string): number {
  const trimmed = tickSize.replace(/0+$/, '');
  const dot = trimmed.indexOf('.');
  return dot === -1 || dot === trimmed.length - 1 ? 0 : trimmed.length - dot - 1;
}

/** Precio con separadores es-ES y decimales fijos: 67432.1 → "67.432,10". */
export function formatPrice(value: number, precision: number): string {
  return nf(precision).format(value);
}

const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';
function toSubscript(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUBSCRIPT[Number(d)])
    .join('');
}

/**
 * Precio para cabecera y listas. Si hay 4 o más ceros tras la coma,
 * los comprime: 0.000012345 → "0,0₄1234".
 */
export function formatPriceCompact(value: number, precision: number): string {
  const abs = Math.abs(value);
  if (abs > 0 && abs < 0.001) {
    const fixed = abs.toFixed(Math.max(precision, 12));
    const decimals = fixed.split('.')[1] ?? '';
    const zeros = decimals.match(/^0*/)![0].length;
    if (zeros >= 4) {
      const significant = decimals.slice(zeros, zeros + 4).replace(/0+$/, '') || '0';
      return `${value < 0 ? '-' : ''}0,0${toSubscript(zeros)}${significant}`;
    }
  }
  return formatPrice(value, precision);
}

const pct = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
/** 0.0123 → "+1,23 %" */
export function formatPercent(fraction: number): string {
  return `${pct.format(fraction * 100)} %`;
}

const compact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
const oneDecimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
/**
 * Volúmenes: 1_200_000 → "1,2 M"; 1_218_700_000 → "1,2 mil M" (Intl en es-ES daría "1218,7 M").
 * Los billones españoles (10¹²) quedan como "B", igual que Intl.
 */
export function formatVolume(value: number): string {
  const abs = Math.abs(value);
  // Umbrales tras redondear a 1 decimal: 999_960_000 no debe salir "1000 M".
  if (abs >= 999_950_000 && abs < 999_950_000_000) return `${oneDecimal.format(value / 1e9)} mil M`;
  return compact.format(value);
}
