import type { LessonArt as Art } from '../../core/lessons';

/** Vela de dibujo: precios de 0 (abajo) a 100 (arriba), apertura, máximo, mínimo y cierre. */
type C = [o: number, h: number, l: number, c: number];

/** Precio (0–100) a coordenada del dibujo (viewBox de 110 de alto, con margen). */
const py = (p: number) => 100 - p * 0.9;

/** Una vela del dibujo. `dim`: contexto (las de antes), más tenue; la protagonista va con `Mark`. */
function Candle({ x, v, w = 14, dim = false }: { x: number; v: C; w?: number; dim?: boolean }) {
  const [o, h, l, c] = v;
  const up = c >= o;
  const top = py(Math.max(o, c));
  // Doji: un cuerpo de 2 de alto para que se vea la cruz.
  const height = Math.max(2, py(Math.min(o, c)) - top);
  return (
    <g opacity={dim ? 0.4 : 1}>
      <line x1={x} x2={x} y1={py(h)} y2={py(l)} className={up ? 'stroke-up' : 'stroke-down'} strokeWidth="2" />
      <rect x={x - w / 2} y={top} width={w} height={height} rx="1.5" className={up ? 'fill-up' : 'fill-down'} />
    </g>
  );
}

/**
 * Marco discontinuo alrededor de las velas protagonistas, con su nombre encima o debajo (no solo por color:
 * hay paletas para daltonismo).
 */
function Mark({ x1, x2, label, below = false }: { x1: number; x2: number; label: string; below?: boolean }) {
  return (
    <g>
      {/* El nombre va fuera del marco (arriba o abajo), sin pisar su borde. */}
      <rect
        x={x1}
        y={below ? 2 : 14}
        width={x2 - x1}
        height="92"
        rx="6"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <text x={(x1 + x2) / 2} y={below ? 106 : 10} textAnchor="middle" className="fill-text text-xs font-semibold">
        {label}
      </text>
    </g>
  );
}

/** Varias velas seguidas, la primera en `x0` y separadas `gap`; las `dim` primeras, tenues. */
function Row({ x0, gap, candles, dim = 0 }: { x0: number; gap: number; candles: C[]; dim?: number }) {
  return (
    <>
      {candles.map((v, i) => (
        <Candle key={i} x={x0 + i * gap} v={v} dim={i < dim} />
      ))}
    </>
  );
}

/**
 * Velas REALES del gráfico para la práctica de «Leer velas»: se escalan a la altura del dibujo y las de la
 * pregunta van enmarcadas (las de antes, tenues, para ver de dónde venía el precio).
 */
export function CandleStrip({
  candles,
  mark,
}: {
  candles: readonly { open: number; high: number; low: number; close: number }[];
  mark: readonly number[];
}) {
  const lo = Math.min(...candles.map((c) => c.low));
  const hi = Math.max(...candles.map((c) => c.high));
  const span = hi - lo || 1;
  // Precio real → 8–95 de la escala del dibujo (dentro del marco, que llega hasta abajo).
  const s = (p: number) => 8 + ((p - lo) / span) * 87;
  const gap = Math.min(30, 220 / Math.max(1, candles.length));
  const x0 = 120 - (gap * (candles.length - 1)) / 2;
  const first = Math.min(...mark);
  const last = Math.max(...mark);
  return (
    <svg
      viewBox="0 0 240 110"
      className="h-28 w-full"
      role="img"
      aria-label={
        mark.length > 1
          ? 'Velas reales del gráfico; las dos de la pregunta van marcadas'
          : 'Velas reales del gráfico; la de la pregunta va marcada'
      }
    >
      {candles.map((c, i) => (
        <Candle key={i} x={x0 + i * gap} v={[s(c.open), s(c.high), s(c.low), s(c.close)]} dim={!mark.includes(i)} />
      ))}
      <Mark
        x1={x0 + first * gap - gap / 2 + 2}
        x2={x0 + last * gap + gap / 2 - 2}
        label={mark.length > 1 ? 'estas dos' : 'esta'}
        below
      />
    </svg>
  );
}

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
          <text x="94" y="18" className="fill-muted text-xs">
            máximo
          </text>
          <text x="94" y="34" className="fill-muted text-xs">
            cierre
          </text>
          <text x="94" y="82" className="fill-muted text-xs">
            apertura
          </text>
          <text x="94" y="100" className="fill-muted text-xs">
            mínimo
          </text>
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
            return (
              <rect
                key={i}
                x={6 + i * 7}
                y={y}
                width="4"
                height={10 + (i % 4) * 3}
                className={up ? 'fill-up' : 'fill-down'}
              />
            );
          })}
          <text x="6" y="106" className="fill-muted text-xs">
            1 minuto
          </text>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={150 + i * 28} y={58 - i * 14} width="18" height={34} className="fill-up" rx="2" />
          ))}
          <text x="150" y="106" className="fill-muted text-xs">
            1 día
          </text>
        </svg>
      );
    case 'trend':
      return (
        <svg {...common} aria-label="Precio que sube en zigzag y una media más suave por debajo">
          <polyline
            points="5,95 30,75 45,85 75,55 90,68 120,40 135,52 165,25 180,38 210,12 235,20"
            fill="none"
            className="stroke-text"
            strokeWidth="2"
          />
          <polyline
            points="5,100 60,85 120,62 180,42 235,28"
            fill="none"
            stroke="var(--ind-ema)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text x="150" y="80" className="text-xs" fill="var(--ind-ema)">
            media
          </text>
        </svg>
      );
    case 'rsi':
      return (
        <svg
          {...common}
          aria-label="Escala del RSI de 0 a 100: sobreventa por debajo de 30 y sobrecompra por encima de 70"
        >
          <rect x="10" y="45" width="220" height="14" rx="7" className="fill-surface-2" />
          <rect x="10" y="45" width="66" height="14" rx="7" className="fill-up" opacity="0.5" />
          <rect x="164" y="45" width="66" height="14" rx="7" className="fill-down" opacity="0.5" />
          <text x="10" y="80" className="fill-muted text-xs">
            0
          </text>
          <text x="70" y="80" className="fill-muted text-xs">
            30
          </text>
          <text x="114" y="80" className="fill-muted text-xs">
            50
          </text>
          <text x="158" y="80" className="fill-muted text-xs">
            70
          </text>
          <text x="214" y="80" className="fill-muted text-xs">
            100
          </text>
          <text x="10" y="35" className="fill-muted text-xs">
            sobreventa
          </text>
          <text x="168" y="35" className="fill-muted text-xs">
            sobrecompra
          </text>
        </svg>
      );
    case 'volume':
      return (
        <svg {...common} aria-label="Barras de volumen: casi todas bajas y una muy alta">
          {[18, 22, 15, 25, 20, 80, 30, 18, 24, 16, 20].map((h, i) => (
            <rect
              key={i}
              x={10 + i * 20}
              y={100 - h}
              width="14"
              height={h}
              className={i === 5 ? 'fill-down' : 'fill-muted'}
              opacity={i === 5 ? 1 : 0.5}
            />
          ))}
          <text x="126" y="28" className="fill-muted text-xs">
            mucha actividad
          </text>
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
    case 'body-sizes':
      return (
        <svg
          {...common}
          aria-label="Una vela de cuerpo grande y casi sin mechas, y una peonza: cuerpo pequeño con mechas largas a los dos lados"
        >
          <Candle x={55} v={[18, 96, 15, 93]} w={24} />
          <Candle x={185} v={[50, 94, 18, 60]} w={24} />
          <text x={55} y={106} textAnchor="middle" className="fill-muted text-xs">
            cuerpo grande
          </text>
          <text x={185} y={106} textAnchor="middle" className="fill-muted text-xs">
            peonza
          </text>
        </svg>
      );
    case 'doji':
      return (
        <svg
          {...common}
          aria-label="Un doji: apertura y cierre al mismo precio, con mechas arriba y abajo; parece una cruz"
        >
          <Candle x={100} v={[50, 92, 10, 50]} w={30} />
          <text x={124} y={py(50) + 4} className="fill-muted text-xs">
            apertura = cierre
          </text>
          <text x={110} y={py(90)} className="fill-muted text-xs">
            máximo
          </text>
          <text x={110} y={py(12)} className="fill-muted text-xs">
            mínimo
          </text>
        </svg>
      );
    case 'doji-types':
      return (
        <svg
          {...common}
          aria-label="Tres doji: de patas largas, libélula (mecha larga abajo) y lápida (mecha larga arriba)"
        >
          <Candle x={40} v={[50, 94, 8, 50]} w={20} />
          <Candle x={120} v={[90, 92, 10, 90]} w={20} />
          <Candle x={200} v={[12, 94, 10, 12]} w={20} />
          <text x={40} y={106} textAnchor="middle" className="fill-muted text-xs">
            patas largas
          </text>
          <text x={120} y={106} textAnchor="middle" className="fill-muted text-xs">
            libélula
          </text>
          <text x={200} y={106} textAnchor="middle" className="fill-muted text-xs">
            lápida
          </text>
        </svg>
      );
    case 'hammer':
      return (
        <svg
          {...common}
          aria-label="Tras varias velas de bajada, una vela de cuerpo pequeño arriba y mecha larga abajo: un martillo"
        >
          <Row
            x0={24}
            gap={30}
            dim={4}
            candles={[
              [95, 97, 76, 78],
              [79, 81, 62, 64],
              [65, 67, 50, 52],
              [53, 55, 40, 42],
            ]}
          />
          <Candle x={168} v={[40, 46, 6, 45]} w={16} />
          <Mark x1={150} x2={186} label="martillo" />
          <text x={8} y={106} className="fill-muted text-xs">
            tras una caída
          </text>
        </svg>
      );
    case 'star':
      return (
        <svg
          {...common}
          aria-label="Tras varias velas de subida, una vela de cuerpo pequeño abajo y mecha larga arriba: una estrella fugaz"
        >
          <Row
            x0={24}
            gap={30}
            dim={4}
            candles={[
              [8, 24, 6, 22],
              [21, 38, 19, 36],
              [35, 52, 33, 50],
              [48, 62, 46, 60],
            ]}
          />
          <Candle x={168} v={[61, 97, 57, 58]} w={16} />
          <Mark x1={150} x2={186} label="estrella fugaz" below />
          <text x={8} y={20} className="fill-muted text-xs">
            tras una subida
          </text>
        </svg>
      );
    case 'engulfing':
      return (
        <svg
          {...common}
          aria-label="Tras una bajada, una vela pequeña de bajada y después otra de subida cuyo cuerpo tapa entero el de la anterior: una envolvente de subida"
        >
          <Row
            x0={24}
            gap={30}
            dim={3}
            candles={[
              [92, 94, 74, 76],
              [77, 79, 58, 60],
              [61, 63, 44, 46],
            ]}
          />
          <Candle x={114} v={[46, 48, 34, 37]} w={16} />
          <Candle x={144} v={[33, 74, 31, 72]} w={20} />
          <Mark x1={98} x2={162} label="envolvente de subida" below />
        </svg>
      );
    case 'morning-star':
      return (
        <svg
          {...common}
          aria-label="Una vela grande de bajada, otra muy pequeña y una grande de subida: una estrella de la mañana"
        >
          <Row
            x0={30}
            gap={30}
            dim={2}
            candles={[
              [94, 96, 80, 82],
              [83, 85, 70, 72],
            ]}
          />
          <Candle x={100} v={[72, 74, 30, 32]} w={18} />
          <Candle x={136} v={[28, 32, 20, 25]} w={14} />
          <Candle x={172} v={[27, 70, 25, 68]} w={18} />
          <Mark x1={84} x2={188} label="estrella de la mañana" below />
        </svg>
      );
    default: {
      // Si se añade un dibujo a `LessonArt` sin su caso, esto no compila.
      const missing: never = art;
      return missing;
    }
  }
}
