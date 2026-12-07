import { kindOfExchange } from '../../core/market';
import { marketDescription } from '../../core/marketNames';
import { timeframeText, type Timeframe } from '../../core/types';
import { useLiveMarket } from '../../state/liveMarket';
import { useSettings, type Palette } from '../../state/settingsStore';

export const COLOR_WORDS: Record<Palette, [string, string]> = {
  'verde-rojo': ['Verde', 'roja'],
  'azul-naranja': ['Azul', 'naranja'],
  'turquesa-magenta': ['Turquesa', 'magenta'],
};

/**
 * Bienvenida del primer uso, encima del gráfico (requisito "Público": que quien no ha visto nunca un gráfico
 * de velas sepa en 30 segundos qué está mirando y por dónde seguir). Se cierra una vez y no vuelve, salvo
 * con "Volver a ver la bienvenida" en Ajustes › Aprende. Sustituye al aviso suelto de las ayudas.
 */
export function WelcomeCard({ exchange, symbol, timeframe, onOpenReading }: {
  exchange: string;
  symbol: string;
  timeframe: Timeframe;
  onOpenReading: () => void;
}) {
  const seen = useSettings((s) => s.welcomeSeen);
  const meta = useLiveMarket((s) => s.meta);
  const palette = useSettings((s) => s.palette);
  if (seen) return null;
  // Los colores de verdad de la paleta elegida (con las de daltonismo no son verde y rojo).
  const [upWord, downWord] = COLOR_WORDS[palette];

  const close = () => {
    const s = useSettings.getState();
    s.setWelcomeSeen(true);
    // El aviso de "toca lo subrayado" ya va aquí dentro: no repetirlo después.
    s.setHelpHintSeen(true);
  };

  const kind = kindOfExchange(exchange);
  const d =
    kind === 'crypto'
      ? meta && meta.symbol === symbol
        ? marketDescription('crypto', meta.base, meta.quote)
        : null
      : kind === 'fx'
        ? marketDescription('fx', symbol.split('/')[0] ?? '', symbol.split('/')[1] ?? '')
        : marketDescription('us', symbol, '');
  const what =
    kind === 'fx'
      ? d?.name
        ? `${d.name.charAt(0).toLowerCase()}${d.name.slice(1)}`
        : 'el precio de una moneda frente a otra'
      : kind === 'us'
        ? `el precio de ${symbol} (una acción o fondo de EE. UU.), en dólares`
        : `el precio de ${d?.name ?? meta?.base ?? symbol}${d?.priceIn ? `, ${d.priceIn.replace(/ \(.*\)$/, '')}` : ''}`;
  // "resume una hora", no "resume 1 hora".
  const span = timeframeText(timeframe).replace(/^1 (minuto|día)/, 'un $1').replace(/^1 (hora|semana)/, 'una $1');

  return (
    <section
      aria-labelledby="welcome-title"
      className="absolute inset-x-3 top-2 z-30 max-h-[calc(100%-1rem)] overflow-y-auto rounded-2xl border border-accent/50 bg-surface p-4 text-sm leading-relaxed shadow-2xl md:right-auto md:max-w-md"
    >
      <h2 id="welcome-title" className="text-base font-semibold">
        Así se lee este gráfico
      </h2>
      <ul className="mt-2 flex flex-col gap-1.5">
        <li>
          Estás viendo <strong>{what}</strong>{kind === 'crypto' ? ', casi al momento' : ''}.
        </li>
        <li>
          Cada barra es una <strong>vela</strong>: resume {span}. <span className="font-medium text-up">{upWord}</span> si
          el precio subió en ese rato, <span className="font-medium text-down">{downWord}</span> si bajó. Arriba puedes cambiar cuánto tiempo
          resume cada vela.
        </li>
        <li>
          ¿Una palabra que no conoces? Toca lo <span className="underline decoration-dotted underline-offset-2">subrayado</span> con ⓘ o
          los «?».
        </li>
        <li>
          En <strong>Lectura</strong>, la app te explica qué suelen indicar las señales del gráfico. Es para aprender: no es un consejo de
          inversión.
        </li>
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            close();
            onOpenReading();
          }}
          className="min-h-11 rounded-xl bg-accent-solid px-4 font-medium text-white"
        >
          Ver la lectura
        </button>
        <button type="button" onClick={close} className="min-h-11 rounded-xl border border-border bg-surface px-4 font-medium">
          Entendido
        </button>
      </div>
    </section>
  );
}
