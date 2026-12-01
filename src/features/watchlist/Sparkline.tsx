import { sparklineGeometry } from '../../core/sparkline';

const W = 64;
const H = 28;

/** Tendencia de 24 h (velas de 1 h). Punteada: precio de apertura de 24 h. */
export function Sparkline({ values, open, up }: { values: number[] | null; open?: number; up: boolean }) {
  if (!values || values.length < 2) {
    return <div className="skeleton h-5 w-16 shrink-0 rounded" aria-hidden />;
  }
  const { points, refY } = sparklineGeometry(values, W, H, { ref: open });
  const color = up ? 'var(--up)' : 'var(--down)';
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0 overflow-visible" aria-hidden>
      {refY !== null ? (
        <line x1="0" x2={W} y1={refY} y2={refY} stroke="var(--text-muted)" strokeOpacity="0.45" strokeDasharray="2 3" strokeWidth="1" />
      ) : null}
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
