/**
 * Geometría de una sparkline para un `<polyline>` SVG de ancho×alto dados.
 * Deja `pad` px arriba y abajo para que el trazo no se corte. Serie plana → línea centrada.
 * `ref` (p. ej. precio de apertura 24 h) entra en la escala y se devuelve su altura `refY`.
 */
export function sparklineGeometry(
  values: readonly number[],
  width: number,
  height: number,
  opts: { pad?: number; ref?: number } = {},
): { points: string; refY: number | null } {
  const pad = opts.pad ?? 2;
  const n = values.length;
  if (n < 2) return { points: '', refY: null };
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const ref = opts.ref;
  if (ref !== undefined && Number.isFinite(ref)) {
    min = Math.min(min, ref);
    max = Math.max(max, ref);
  }
  const range = max - min;
  const h = height - pad * 2;
  const y = (v: number) => (range === 0 ? height / 2 : pad + h - ((v - min) / range) * h);
  const step = width / (n - 1);
  let points = '';
  for (let i = 0; i < n; i++) points += `${i ? ' ' : ''}${+(i * step).toFixed(1)},${+y(values[i]).toFixed(1)}`;
  return { points, refY: ref !== undefined && Number.isFinite(ref) ? +y(ref).toFixed(1) : null };
}

export function sparklinePoints(values: readonly number[], width: number, height: number, pad = 2): string {
  return sparklineGeometry(values, width, height, { pad }).points;
}
