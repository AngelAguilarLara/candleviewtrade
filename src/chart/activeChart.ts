import type { ChartController } from './chartController';

/** El gráfico que se ve ahora (uno a la vez), para que otras partes de la UI puedan pedir su imagen sin tocar lightweight-charts. */
let current: ChartController | null = null;

export function setActiveChart(ctrl: ChartController | null): void {
  current = ctrl;
}

export function activeChart(): ChartController | null {
  return current;
}
