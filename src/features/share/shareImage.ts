/**
 * Compone la imagen que se comparte: cabecera (mercado, precio, cambio y fecha), el gráfico y un pie con la fuente,
 * los créditos de TradingView y el aviso de que no es asesoramiento. Sin React.
 */
export interface ShareText {
  title: string;
  price: string;
  /** "+1,23 %" o null. */
  change: string | null;
  up: boolean;
  /** "Velas de 1 hora · 7 dic, 14:05". */
  subtitle: string;
  footer: string;
}

export interface ShareColors {
  bg: string;
  text: string;
  muted: string;
  up: string;
  down: string;
}

const PAD = 32;
const HEAD = 132;
/** Del borde inferior del gráfico a la primera línea del pie, y alto de cada línea. */
const FOOT_GAP = 30;
const LINE = 20;
const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function composeShareImage(chart: HTMLCanvasElement, t: ShareText, c: ShareColors, pixelRatio = 1): HTMLCanvasElement {
  // La captura viene en píxeles del dispositivo (en pantallas retina, el doble): el texto se escala igual.
  const scale = Math.max(1, pixelRatio);
  const out = document.createElement('canvas');
  out.width = chart.width + PAD * 2 * scale;
  const g = out.getContext('2d');
  if (!g) return chart;
  // El pie ocupa las líneas que necesite (en un móvil estrecho, 3): se mide antes de fijar la altura.
  g.font = `400 15px ${FONT}`;
  const footer = lines(g, t.footer, out.width / scale - PAD * 2);
  out.height = chart.height + (HEAD + FOOT_GAP + footer.length * LINE + PAD / 2) * scale;
  // Cambiar el tamaño del lienzo reinicia su estado.
  g.fillStyle = c.bg;
  g.fillRect(0, 0, out.width, out.height);
  g.scale(scale, scale);

  g.textBaseline = 'alphabetic';
  g.fillStyle = c.text;
  g.font = `600 26px ${FONT}`;
  g.fillText(t.title, PAD, 48);
  g.font = `700 34px ${FONT}`;
  g.fillText(t.price, PAD, 92);
  if (t.change) {
    const x = PAD + g.measureText(t.price).width + 16;
    g.font = `600 22px ${FONT}`;
    g.fillStyle = t.up ? c.up : c.down;
    g.fillText(`${t.up ? '▲' : '▼'} ${t.change}`, x, 90);
  }
  g.fillStyle = c.muted;
  g.font = `400 18px ${FONT}`;
  g.fillText(t.subtitle, PAD, 120);

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(chart, PAD * scale, HEAD * scale);
  g.scale(scale, scale);

  g.fillStyle = c.muted;
  g.font = `400 15px ${FONT}`;
  footer.forEach((row, i) => g.fillText(row, PAD, HEAD + chart.height / scale + FOOT_GAP + i * LINE));
  return out;
}

/** Parte el texto en líneas que quepan en `max` px con la fuente actual. */
function lines(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (g.measureText(next).width > max && row) {
      out.push(row);
      row = word;
    } else row = next;
  }
  if (row) out.push(row);
  return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

/** "BTC/USDT" → "btc-usdt"; nombre de archivo seguro. */
export function shareFileName(title: string, now = new Date()): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'grafico';
  const d = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  return `candleviewtrade-${slug}-${d}.png`;
}
