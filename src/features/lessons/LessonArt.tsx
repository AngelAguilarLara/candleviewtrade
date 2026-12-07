import type { LessonArt as Art } from '../../core/lessons';

/** Dibujos sencillos de las lecciones, con los colores del tema y de la paleta elegida. */
export function LessonArt({ art }: { art: Art }) {
  const common = { viewBox: '0 0 240 110', className: 'h-28 w-full', role: 'img' as const };
  switch (art) {
    case 'candle':
      return (
        <svg {...common} aria-label="Dos velas: una de subida y una de bajada, con sus mechas">
          {/* Vela de subida */}
          <line x1="70" x2="70" y1="10" y2="100" className="stroke-up" strokeWidth="2" />
          <rect x="56" y="30" width="28" height="50" rx="2" className="fill-up" />
          <text x="94" y="18" className="fill-muted text-xs">máximo</text>
          <text x="94" y="34" className="fill-muted text-xs">cierre</text>
          <text x="94" y="82" className="fill-muted text-xs">apertura</text>
          <text x="94" y="100" className="fill-muted text-xs">mínimo</text>
          {/* Vela de bajada */}
          <line x1="190" x2="190" y1="20" y2="95" className="stroke-down" strokeWidth="2" />
          <rect x="176" y="35" width="28" height="40" rx="2" className="fill-down" />
        </svg>
      );
    case 'timeframes':
      return (
        <svg {...common} aria-label="El mismo precio visto con velas cortas (muchas) y con velas largas (pocas)">
          {Array.from({ length: 16 }, (_, i) => {
            const up = [0, 2, 3, 5, 8, 9, 11, 14].includes(i);
            const y = 60 - i * 2 + (i % 3) * 6;
            return <rect key={i} x={6 + i * 7} y={y} width="4" height={10 + (i % 4) * 3} className={up ? 'fill-up' : 'fill-down'} />;
          })}
          <text x="6" y="106" className="fill-muted text-xs">1 minuto</text>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={150 + i * 28} y={58 - i * 14} width="18" height={34} className="fill-up" rx="2" />
          ))}
          <text x="150" y="106" className="fill-muted text-xs">1 día</text>
        </svg>
      );
    case 'trend':
      return (
        <svg {...common} aria-label="Precio que sube en zigzag y una media más suave por debajo">
          <polyline points="5,95 30,75 45,85 75,55 90,68 120,40 135,52 165,25 180,38 210,12 235,20" fill="none" className="stroke-text" strokeWidth="2" />
          <polyline points="5,100 60,85 120,62 180,42 235,28" fill="none" stroke="var(--ind-ema)" strokeWidth="3" strokeLinecap="round" />
          <text x="150" y="80" className="text-xs" fill="var(--ind-ema)">media</text>
        </svg>
      );
    case 'rsi':
      return (
        <svg {...common} aria-label="Escala del RSI de 0 a 100: sobreventa por debajo de 30 y sobrecompra por encima de 70">
          <rect x="10" y="45" width="220" height="14" rx="7" className="fill-surface-2" />
          <rect x="10" y="45" width="66" height="14" rx="7" className="fill-up" opacity="0.5" />
          <rect x="164" y="45" width="66" height="14" rx="7" className="fill-down" opacity="0.5" />
          <text x="10" y="80" className="fill-muted text-xs">0</text>
          <text x="70" y="80" className="fill-muted text-xs">30</text>
          <text x="114" y="80" className="fill-muted text-xs">50</text>
          <text x="158" y="80" className="fill-muted text-xs">70</text>
          <text x="214" y="80" className="fill-muted text-xs">100</text>
          <text x="10" y="35" className="fill-muted text-xs">sobreventa</text>
          <text x="168" y="35" className="fill-muted text-xs">sobrecompra</text>
        </svg>
      );
    case 'volume':
      return (
        <svg {...common} aria-label="Barras de volumen: casi todas bajas y una muy alta">
          {[18, 22, 15, 25, 20, 80, 30, 18, 24, 16, 20].map((h, i) => (
            <rect key={i} x={10 + i * 20} y={100 - h} width="14" height={h} className={i === 5 ? 'fill-down' : 'fill-muted'} opacity={i === 5 ? 1 : 0.5} />
          ))}
          <text x="126" y="28" className="fill-muted text-xs">mucha actividad</text>
        </svg>
      );
    case 'noise':
      return (
        <svg {...common} aria-label="Una línea de precio que sube y baja sin un patrón claro">
          <polyline
            points="5,55 18,40 30,70 42,48 55,62 68,35 80,58 92,45 105,72 118,50 130,60 143,30 155,66 168,44 180,58 193,38 205,62 218,48 235,55"
            fill="none"
            className="stroke-text"
            strokeWidth="2"
          />
        </svg>
      );
  }
}
