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

/**
 * Precio para cabecera y listas. Los precios diminutos (menos de 0,001) se escriben enteros pero con solo
 * 4 cifras significativas: 0.000012345 → "0,00001234". (Antes se comprimían los ceros con un subíndice,
 * "0,0₄1234", que quien no conoce esa notación no sabe leer.)
 */
export function formatPriceCompact(value: number, precision: number): string {
  // Redondeo a 4 cifras significativas ANTES de escribirlo (toFixed(20) enseña el binario: 0,00007 → "0,00006999").
  const abs = Number(Math.abs(value).toPrecision(4));
  if (abs > 0 && abs < 0.001) {
    const exp = Math.floor(Math.log10(abs));
    const zeros = -exp - 1;
    if (zeros >= 4) {
      const significant = String(Math.round(abs * 10 ** (3 - exp))).replace(/0+$/, '') || '0';
      return `${value < 0 ? '-' : ''}0,${'0'.repeat(zeros)}${significant}`;
    }
    // Con 3 ceros o menos se escribe normal, pero ya redondeado (0,0000999999 → 0,0001).
    return formatPrice(value < 0 ? -abs : abs, precision);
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
