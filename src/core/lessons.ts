import type { GlossaryId } from './glossary';

/**
 * Micro-lecciones: 2 minutos cada una, 3 pasos y una pregunta (requisito "Público": aprender a leer el gráfico
 * sin saber nada de bolsa). Describen y explican; nunca dicen qué comprar ni vender.
 */
export type LessonArt = 'candle' | 'timeframes' | 'trend' | 'rsi' | 'volume' | 'noise';

export interface LessonStep {
  title: string;
  text: string;
  art?: LessonArt;
  /** Término del glosario para "Saber más". */
  glossary?: GlossaryId;
}

export interface LessonOption {
  text: string;
  correct?: boolean;
  /** Por qué es (o no es) la respuesta: se enseña SIEMPRE, acierte o no. */
  why: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** Una línea: qué aprenderás. */
  summary: string;
  steps: LessonStep[];
  quiz: { question: string; options: LessonOption[] };
}

export const LESSONS: readonly Lesson[] = [
  {
    id: 'vela',
    title: 'Leer una vela',
    summary: 'Qué cuenta cada barra del gráfico.',
    steps: [
      {
        title: 'Una vela es un resumen',
        text: 'Cada barra del gráfico resume lo que hizo el precio durante un rato: una hora, un día… Empieza en un precio (apertura) y termina en otro (cierre).',
        art: 'candle',
        glossary: 'vela',
      },
      {
        title: 'El color dice si subió o bajó',
        text: 'Si terminó más arriba de donde empezó, se pinta con el color de subida; si terminó más abajo, con el de bajada. El cuerpo grueso va de la apertura al cierre.',
        art: 'candle',
        glossary: 'apertura-cierre',
      },
      {
        title: 'Las mechas: hasta dónde llegó',
        text: 'Las líneas finas de arriba y abajo marcan el precio más alto y el más bajo de ese rato. Una mecha larga quiere decir que el precio llegó lejos pero no se quedó ahí.',
        art: 'candle',
        glossary: 'mecha',
      },
    ],
    quiz: {
      question: 'Una vela de color de subida con una mecha superior muy larga. ¿Qué pasó en ese rato?',
      options: [
        { text: 'El precio bajó todo el rato.', why: 'No: si hubiera bajado, la vela sería del color de bajada.' },
        { text: 'El precio subió mucho, pero luego bajó parte de lo subido, y aun así cerró por encima de donde empezó.', correct: true, why: 'Eso es: la mecha marca el máximo que tocó, y el color dice que cerró más alto que la apertura.' },
        { text: 'Va a seguir subiendo seguro.', why: 'Una vela cuenta lo que ya pasó; no dice lo que pasará después.' },
      ],
    },
  },
  {
    id: 'temporalidad',
    title: 'El mismo precio, distintas lupas',
    summary: 'Por qué el gráfico cambia tanto con 1 minuto o con 1 día.',
    steps: [
      {
        title: 'Cada vela puede durar distinto',
        text: 'Arriba eliges cuánto tiempo resume cada vela: desde 1 minuto hasta 1 semana. Los precios son los mismos; cambia la "lupa" con la que los miras. «Último mes» y «Todo», a la derecha, eligen la lupa por ti.',
        art: 'timeframes',
        glossary: 'temporalidad',
      },
      {
        title: 'De cerca hay mucho ruido',
        text: 'Con velas de 1 o 5 minutos, el precio sube y baja sin parar por motivos que no importan a largo plazo. Es como mirar las olas en vez de la marea.',
        art: 'noise',
      },
      {
        title: 'De lejos se ve el camino',
        text: 'Con velas de 1 día o 1 semana se ve hacia dónde ha ido el precio en meses. Una caída que asusta en 5 minutos puede ser un pequeño escalón en el gráfico diario.',
        art: 'timeframes',
      },
    ],
    quiz: {
      question: 'Ves una bajada fuerte en velas de 1 minuto. ¿Qué conviene mirar para ponerla en contexto?',
      options: [
        { text: 'Nada: si baja en 1 minuto, bajará también en el diario.', why: 'No necesariamente: lo que en 1 minuto parece enorme muchas veces apenas se nota en el diario.' },
        { text: 'Velas de 1 minuto todavía más cerca.', why: 'Más cerca hay todavía más ruido: no ayuda a ver el contexto.' },
        { text: 'El gráfico con velas de 1 día, para ver si es algo grande o un movimiento pequeño.', correct: true, why: 'Eso es: cambiar a una lupa más lejana enseña el tamaño real del movimiento.' },
      ],
    },
  },
  {
    id: 'tendencia',
    title: 'Tendencia y medias',
    summary: 'Cómo ver hacia dónde va el precio "de fondo".',
    steps: [
      {
        title: 'La tendencia es la dirección de fondo',
        text: 'Si el precio hace máximos cada vez más altos y mínimos cada vez más altos, se dice que tiene tendencia al alza. Al revés, a la baja. Si va de lado, no hay tendencia clara.',
        art: 'trend',
        glossary: 'tendencia',
      },
      {
        title: 'Una media suaviza los saltos',
        text: 'Una media móvil es el precio medio de las últimas velas (por ejemplo, 20 o 50). Dibuja una línea más tranquila que el precio y ayuda a ver la dirección sin tanto ruido.',
        art: 'trend',
        glossary: 'media-movil',
      },
      {
        title: 'Lo que dice (y lo que no)',
        text: 'Si el precio está por encima de su media, últimamente ha predominado la subida. Pero la media va detrás del precio: describe lo que ya pasó y a menudo cambia de dirección tarde.',
        glossary: 'cruce-medias',
      },
    ],
    quiz: {
      question: 'El precio está por encima de su media de 50 velas. ¿Qué significa?',
      options: [
        { text: 'Que es buen momento para comprar.', why: 'No: la app no da consejos, y una media no predice. Muchas veces el precio se da la vuelta poco después.' },
        { text: 'Que en las últimas velas ha predominado la subida.', correct: true, why: 'Eso es: describe lo que ha pasado, no lo que pasará.' },
        { text: 'Que el precio no puede bajar de la media.', why: 'Puede bajar en cualquier momento: la media no es un suelo.' },
      ],
    },
  },
  {
    id: 'rsi',
    title: 'El RSI y la sobreventa',
    summary: 'Qué quiere decir "sobrecompra" y por qué falla tanto.',
    steps: [
      {
        title: 'Un termómetro de 0 a 100',
        text: 'El RSI mide si en las últimas velas han pesado más las subidas o las bajadas. Cerca de 50, equilibrio. Por encima de 70 se dice "sobrecompra"; por debajo de 30, "sobreventa".',
        art: 'rsi',
        glossary: 'rsi',
      },
      {
        title: 'Lo que la gente interpreta',
        text: 'Con sobreventa, algunos piensan que el precio ha bajado "demasiado" y puede rebotar. Con sobrecompra, que ha subido demasiado y puede frenar.',
        art: 'rsi',
        glossary: 'sobrecompra',
      },
      {
        title: 'Por qué falla a menudo',
        text: 'En una tendencia fuerte, el RSI puede quedarse en sobrecompra o en sobreventa durante mucho tiempo mientras el precio sigue en la misma dirección. Es una pista, no una regla.',
        glossary: 'senales',
      },
    ],
    quiz: {
      question: 'El RSI está en 25 (sobreventa). ¿Qué es lo más correcto?',
      options: [
        { text: 'El precio va a subir seguro.', why: 'No: en una caída fuerte el RSI puede seguir bajo mucho tiempo.' },
        { text: 'El mercado está cerrado.', why: 'El RSI no tiene nada que ver con el horario: solo mira las velas.' },
        { text: 'Las bajadas han pesado mucho últimamente; a veces llega un rebote, pero muchas veces sigue bajando.', correct: true, why: 'Eso es: describe lo que ha pasado y es una pista débil de lo que puede pasar.' },
      ],
    },
  },
  {
    id: 'volumen',
    title: 'El volumen',
    summary: 'Cuánta gente está comprando y vendiendo.',
    steps: [
      {
        title: 'Las barras de abajo',
        text: 'Debajo del gráfico, cada barra es cuánto se compró y vendió en esa vela. Barras altas: mucha actividad. Barras bajas: poca.',
        art: 'volume',
        glossary: 'volumen',
      },
      {
        title: 'Un movimiento con mucha gente',
        text: 'Si el precio sube o baja con mucho volumen, mucha gente ha participado en ese movimiento. Con poco volumen, pocas operaciones han bastado para mover el precio.',
        art: 'volume',
      },
      {
        title: 'Lo que no dice',
        text: 'El volumen no dice quién tiene razón: en cada compra hay alguien vendiendo. Tampoco dice hacia dónde irá el precio. En divisas no hay un volumen fiable, por eso la app no lo enseña ahí.',
      },
    ],
    quiz: {
      question: 'Una vela de bajada con el volumen más alto del día. ¿Qué indica?',
      options: [
        { text: 'Que mucha gente compró y vendió mientras el precio bajaba.', correct: true, why: 'Eso es: el volumen mide actividad, no dirección.' },
        { text: 'Que hubo más vendedores que compradores.', why: 'En cada operación hay un comprador y un vendedor: siempre son los mismos.' },
        { text: 'Que mañana subirá.', why: 'El volumen no predice el precio de mañana.' },
      ],
    },
  },
  {
    id: 'riesgo',
    title: 'Por qué nadie acierta siempre',
    summary: 'Señales, noticias y lo que la app nunca hará.',
    steps: [
      {
        title: 'Las señales son pistas débiles',
        text: 'Los indicadores resumen el pasado. Los estudios muestran que, por sí solos, aciertan poco más que el azar en muchos mercados. Por eso la app los explica pero no los convierte en consejos.',
        art: 'noise',
        glossary: 'senales',
      },
      {
        title: 'Las noticias llegan tarde',
        text: 'Cuando lees una noticia, muchas veces el precio ya se había movido. Y que el precio se mueva a la vez que una noticia no prueba que la noticia sea la causa.',
        glossary: 'noticias',
      },
      {
        title: 'Lo que no hace esta app',
        text: 'No te dice qué comprar ni vender, no conoce tu situación y no gana nada con lo que hagas. Si alguna vez inviertes, hazlo con dinero que puedas permitirte perder y, mejor, con asesoramiento profesional.',
      },
    ],
    quiz: {
      question: 'Todos los indicadores dicen "al alza". ¿Qué es lo más sensato pensar?',
      options: [
        { text: 'Que es una oportunidad segura.', why: 'En los mercados no hay nada seguro: las señales fallan a menudo, incluso cuando coinciden.' },
        { text: 'Que el precio ha subido últimamente, y que eso no garantiza nada sobre lo que hará.', correct: true, why: 'Eso es: los indicadores describen el pasado reciente; el futuro sigue siendo incierto.' },
        { text: 'Que la app me recomienda comprar.', why: 'La app nunca recomienda: solo explica lo que dicen los indicadores.' },
      ],
    },
  },
];

export function lessonById(id: string): Lesson | null {
  return LESSONS.find((l) => l.id === id) ?? null;
}
