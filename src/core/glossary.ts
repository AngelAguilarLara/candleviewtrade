import type { MarketKind } from './market';

/**
 * Glosario "¿Qué es esto?" para gente SIN formación en bolsa (requisito "Público" de CLAUDE.md).
 * Lenguaje llano, con analogías cotidianas. Nunca imperativos ni valoraciones (lo vigila un test).
 *
 *  - short:  1–2 frases (lo primero que se lee).
 *  - how:    cómo leerlo en la pantalla.
 *  - caveat: "ojo": limitaciones.
 */
export interface GlossaryEntry {
  id: GlossaryId;
  title: string;
  short: string;
  how: string;
  caveat: string;
}

export type GlossaryId =
  | 'vela'
  | 'temporalidad'
  | 'tipos'
  | 'heikin'
  | 'huecas'
  | 'volumen'
  | 'cambio'
  | 'rango'
  | 'posicion'
  | 'vwap'
  | 'operaciones'
  | 'cierreAnterior'
  | 'velaActual'
  | 'estado'
  | 'horario'
  | 'ema'
  | 'sma'
  | 'bb'
  | 'rsi'
  | 'macd'
  | 'sobrecompra'
  | 'cruce';

type Text = Omit<GlossaryEntry, 'id'>;
/** Texto único o con variantes por mercado (lo que no tenga variante usa `default`). */
type Variants = Text | ({ default: Text } & Partial<Record<MarketKind, Text>>);

const G: Record<GlossaryId, Variants> = {
  vela: {
    title: 'Vela',
    short:
      'Cada vela resume lo que hizo el precio en un rato: dónde empezó, dónde acabó y hasta dónde llegó. Como el parte del tiempo de un día: temperatura al empezar, al acabar, la máxima y la mínima.',
    how: 'El cuerpo (la parte gruesa) va del precio de apertura al de cierre. Las líneas finas (mechas) marcan el máximo y el mínimo que llegó a tocar. Si cerró por encima de donde abrió, la vela es del color de subida; si cerró por debajo, del de bajada.',
    caveat: 'Una sola vela cuenta muy poco: lo que da contexto es ver muchas seguidas.',
  },
  temporalidad: {
    title: 'Temporalidad',
    short:
      'Lo que dura cada vela: 1 minuto, 1 hora, 1 día… Es como el zoom de una cámara: con velas de 1 día ves la película larga; con velas de 1 minuto, el detalle del momento.',
    how: 'Elige arriba 1m, 5m, 15m, 1h, 4h, 1D (un día) o 1S (una semana). El mismo mercado puede verse al alza en un zoom y a la baja en otro.',
    caveat: 'En zooms muy cortos (1 y 5 minutos) hay mucho "ruido": movimientos que no significan casi nada.',
  },
  tipos: {
    title: 'Tipos de gráfico',
    short: 'Formas distintas de dibujar los mismos precios. Las velas son las más completas; la línea, la más sencilla.',
    how: 'Velas y barras muestran apertura, cierre, máximo y mínimo. Línea y área solo unen los precios de cierre. Heikin-Ashi y velas huecas son variantes para ver mejor las rachas.',
    caveat: 'Cambiar el tipo no cambia los datos, solo cómo se ven.',
  },
  heikin: {
    title: 'Heikin-Ashi',
    short: 'Velas "alisadas": cada una se calcula con promedios de la anterior, así las rachas se ven más limpias.',
    how: 'Varias velas seguidas del mismo color indican una racha. Sirven para ver la tendencia de un vistazo.',
    caveat: 'Sus precios NO son los reales. El precio de arriba y los datos de la vela bajo el dedo siguen siendo los reales.',
  },
  huecas: {
    title: 'Velas huecas',
    short: 'Como las velas normales, pero las de subida van vacías por dentro y las de bajada, rellenas.',
    how: 'La forma (hueca o rellena) dice si subió o bajó sin depender del color: útil si cuesta distinguir los colores.',
    caveat: 'Muestran exactamente los mismos datos que las velas normales.',
  },
  volumen: {
    default: {
      title: 'Volumen',
      short:
        'Cuánto se ha intercambiado en ese rato. Mucho volumen significa mucha actividad: como un puesto del mercadillo con cola frente a uno vacío.',
      how: 'Son las barras de abajo del gráfico: cuanto más altas, más actividad hubo en esa vela. Su color sigue al de la vela.',
      caveat: 'Un movimiento de precio con poco volumen suele tener menos detrás que uno con mucho, pero no siempre.',
    },
    fx: {
      title: 'Volumen (divisas)',
      short: 'En divisas no hay un volumen único y público: el cambio de monedas se negocia entre bancos de todo el mundo.',
      how: 'Por eso en divisas no se muestran barras de volumen.',
      caveat: 'Cualquier "volumen" de divisas que veas en otro sitio es solo una aproximación.',
    },
  },
  cambio: {
    default: {
      title: 'Cambio 24 h',
      short: 'Cuánto ha subido o bajado el precio respecto a hace exactamente 24 horas, en dinero y en porcentaje.',
      how: '▲ y en positivo: está más alto que hace 24 h. ▼ y en negativo: más bajo.',
      caveat: 'Es una ventana que se mueve: no es "lo de hoy" desde las 00:00, sino las últimas 24 horas en cada momento.',
    },
    us: {
      title: 'Cambio de hoy',
      short: 'Cuánto ha subido o bajado el precio desde el cierre de la sesión anterior de la bolsa.',
      how: '▲ y en positivo: está por encima del cierre anterior. ▼ y en negativo: por debajo. Con la bolsa cerrada, es el cambio de la última sesión.',
      caveat: 'La bolsa de EE. UU. solo abre unas horas al día (en hora española, normalmente de 15:30 a 22:00).',
    },
    fx: {
      title: 'Cambio de hoy',
      short: 'Cuánto ha cambiado el precio de la divisa desde el cierre anterior.',
      how: '▲ y en positivo: la primera moneda vale más en la segunda que en el cierre anterior. ▼: vale menos.',
      caveat: 'Las divisas se mueven poco en porcentaje: un 1 % en un día ya es un movimiento grande para ellas.',
    },
  },
  rango: {
    default: {
      title: 'Rango 24 h',
      short: 'El precio más bajo y el más alto de las últimas 24 horas: cuánto se ha movido y entre qué valores.',
      how: 'La barra va del mínimo (izquierda) al máximo (derecha) y el punto marca dónde está el precio ahora.',
      caveat: 'Un rango amplio indica mucho movimiento, que también puede ser hacia abajo.',
    },
    us: {
      title: 'Rango de hoy',
      short: 'El precio más bajo y el más alto de la sesión de hoy en la bolsa.',
      how: 'La barra va del mínimo (izquierda) al máximo (derecha) y el punto marca dónde está el precio ahora.',
      caveat: 'Al abrir la bolsa el rango es muy pequeño y se va ensanchando durante el día.',
    },
    fx: {
      title: 'Rango de hoy',
      short: 'El precio más bajo y el más alto de la divisa en el día.',
      how: 'La barra va del mínimo (izquierda) al máximo (derecha) y el punto marca dónde está el precio ahora.',
      caveat: 'En divisas los rangos suelen ser estrechos en porcentaje.',
    },
  },
  posicion: {
    title: 'Posición en el rango',
    short: 'Dónde está el precio entre el mínimo y el máximo: 0 % es justo en el mínimo y 100 %, justo en el máximo.',
    how: 'Un 50 % es la mitad del camino. Cerca de 100 %: está en lo más alto del periodo; cerca de 0 %, en lo más bajo.',
    caveat: 'Estar arriba del rango no dice si seguirá subiendo o no: solo describe dónde está ahora.',
  },
  vwap: {
    title: 'Precio medio (ponderado por volumen)',
    short:
      'El precio medio al que se ha negociado, contando más donde más se negoció. Como una nota media en la que los exámenes grandes cuentan más.',
    how: 'Entre paréntesis se ve si el precio actual está por encima (+) o por debajo (−) de esa media.',
    caveat: 'Mucha gente lo mira como referencia del "precio normal" del periodo, pero no es un valor "justo" ni una predicción.',
  },
  operaciones: {
    title: 'Operaciones',
    short: 'Cuántos intercambios se han hecho en las últimas 24 horas (cada vez que alguien cambia una cantidad por otra).',
    how: 'Más operaciones = más gente moviéndose en ese mercado.',
    caveat: 'Muchas operaciones pequeñas pueden mover menos dinero que unas pocas grandes: por eso también se muestra el volumen.',
  },
  cierreAnterior: {
    title: 'Cierre anterior',
    short: 'El precio al que terminó la sesión anterior. El cambio de "hoy" se mide desde aquí.',
    how: 'Si el precio actual está por encima, el cambio de hoy es positivo.',
    caveat: 'Entre un cierre y la siguiente apertura el precio puede dar un salto (por noticias de la noche, por ejemplo).',
  },
  velaActual: {
    title: 'Vela actual',
    short: 'La vela que todavía se está formando: hasta que su tiempo termine, su cierre puede cambiar.',
    how: '"Cierra en" es el tiempo que le queda. Al llegar a cero, esa vela queda fija y empieza otra.',
    caveat: 'Mientras se forma, la vela puede cambiar mucho: no la des por buena hasta que cierre.',
  },
  estado: {
    title: 'Estado de los datos',
    short: 'Dice si lo que ves es al momento, actualizado cada cierto tiempo, guardado o del mercado cerrado.',
    how: '"En vivo": llega al momento (cripto). "Actualizado a las…": se consulta cada cierto tiempo (bolsa y divisas, plan gratuito). "Cerrado": el mercado no abre ahora. "Sin conexión" o "datos de…": es lo último que se guardó.',
    caveat: 'Con datos guardados o con el mercado cerrado el precio puede no coincidir con el actual de otra app.',
  },
  horario: {
    title: 'Horario del mercado',
    short: 'Las cripto se negocian a todas horas. La bolsa de EE. UU. solo abre unas horas los días laborables y las divisas, 24 horas de lunes a viernes.',
    how: 'Fuera de horario el precio no cambia y la app lo indica como "Cerrado", con la hora a la que vuelve a abrir (en tu hora local).',
    caveat: 'Los precios de bolsa y divisas de esta app se consultan cada cierto tiempo, así que pueden ir algo por detrás de los de un bróker.',
  },
  ema: {
    title: 'Media exponencial (EMA 20)',
    short:
      'Una línea con la media de los últimos 20 cierres, dando más peso a los más recientes. Suaviza los vaivenes y reacciona bastante rápido.',
    how: 'Si el precio está por encima de la línea, lo reciente va mejor que la media; si está por debajo, peor. Se suele mirar junto a la media de 50.',
    caveat: 'Al dar más peso a lo reciente, también se despista más con los movimientos bruscos.',
  },
  sma: {
    title: 'Media simple (SMA 50)',
    short:
      'Una línea con la media de los últimos 50 cierres. Suaviza los vaivenes para ver hacia dónde va el precio, como la temperatura media del mes en vez de la de cada hora.',
    how: 'Línea subiendo: el precio lleva tiempo subiendo de media. Precio por encima de la línea: va mejor que su media de las últimas 50 velas.',
    caveat: 'Siempre va algo por detrás del precio: avisa de los cambios cuando ya han empezado.',
  },
  bb: {
    title: 'Bandas de Bollinger',
    short:
      'Dos líneas alrededor de una media que se separan cuando el precio se mueve mucho y se juntan cuando está tranquilo. Miden lo "nervioso" que está el precio.',
    how: 'Bandas anchas: mucho movimiento. Bandas estrechas: calma, que a veces precede a un movimiento grande (sin decir hacia dónde). El precio pasa la mayor parte del tiempo entre las dos.',
    caveat: 'Tocar una banda no significa que vaya a rebotar: en rachas marcadas el precio puede ir "pegado" a una banda mucho tiempo.',
  },
  rsi: {
    title: 'RSI (14)',
    short:
      'Un número de 0 a 100 que mide el ritmo de las subidas frente a las bajadas recientes. Es un termómetro del ritmo, no una predicción.',
    how: 'Por encima de 70 suele decirse que ha subido mucho y deprisa; por debajo de 30, que ha bajado mucho y deprisa. Alrededor de 50, ritmo equilibrado. Las líneas punteadas marcan 70 y 30.',
    caveat: 'En rachas marcadas el RSI puede quedarse por encima de 70 (o por debajo de 30) mucho tiempo sin que el precio se dé la vuelta.',
  },
  macd: {
    title: 'MACD (12, 26, 9)',
    short:
      'Compara una media rápida con una lenta para ver si el impulso del precio gana o pierde fuerza.',
    how: 'La línea continua es la diferencia entre las dos medias; la discontinua (señal) es su media suavizada. Las barras muestran la distancia entre ambas: si crecen, el impulso aumenta; si encogen, se va agotando.',
    caveat: 'Se basa en medias, así que llega tarde: en mercados sin dirección da muchos avisos que no llevan a nada.',
  },
  sobrecompra: {
    title: 'Sobrecompra y sobreventa',
    short: 'Etiquetas para cuando el precio ha subido (o bajado) mucho y muy deprisa, normalmente según el RSI (por encima de 70 o por debajo de 30).',
    how: 'Se interpretan como "el ritmo es extremo", no como "va a girar".',
    caveat: 'Un precio puede seguir "sobrecomprado" durante días o semanas mientras sigue subiendo.',
  },
  cruce: {
    title: 'Cruce de medias',
    short: 'Cuando la media rápida (EMA 20) atraviesa a la lenta (SMA 50). Se interpreta como un posible cambio de dirección.',
    how: 'Rápida pasa por encima de la lenta: lo reciente empieza a ir mejor que lo de antes. Pasa por debajo: al revés.',
    caveat: 'Llega tarde y, cuando el precio va de lado, da muchos avisos falsos.',
  },
};

/** Entrada del glosario (con la variante del mercado si la hay). */
export function glossaryEntry(id: GlossaryId, kind: MarketKind = 'crypto'): GlossaryEntry {
  const v = G[id];
  const text = 'default' in v ? (v[kind] ?? v.default) : v;
  return { id, ...text };
}

export function isGlossaryId(x: string): x is GlossaryId {
  return Object.prototype.hasOwnProperty.call(G, x);
}

/** Secciones de "Aprende" (Ajustes). */
export const GLOSSARY_SECTIONS: { title: string; ids: GlossaryId[] }[] = [
  { title: 'El gráfico', ids: ['vela', 'temporalidad', 'tipos', 'heikin', 'huecas', 'volumen'] },
  { title: 'Los datos', ids: ['cambio', 'rango', 'posicion', 'vwap', 'operaciones', 'cierreAnterior', 'velaActual', 'estado', 'horario'] },
  { title: 'Indicadores', ids: ['ema', 'sma', 'bb', 'rsi', 'macd'] },
  { title: 'Expresiones', ids: ['sobrecompra', 'cruce'] },
];

/** Todas las variantes de texto (para el test de lenguaje). */
export function allGlossaryTexts(): string[] {
  const out: string[] = [];
  for (const v of Object.values(G)) {
    const texts = 'default' in v ? Object.values(v) : [v];
    for (const t of texts as Text[]) out.push(t.title, t.short, t.how, t.caveat);
  }
  return out;
}
