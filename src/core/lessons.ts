import type { GlossaryId } from './glossary';

/**
 * Micro-lecciones: 2 minutos cada una, 3 pasos y una pregunta (requisito "Público": aprender a leer el gráfico
 * sin saber nada de bolsa). Describen y explican; nunca dicen qué comprar ni vender.
 */
export type LessonArt =
  | 'candle'
  | 'timeframes'
  | 'trend'
  | 'rsi'
  | 'volume'
  | 'noise'
  | 'body-sizes'
  | 'doji'
  | 'doji-types'
  | 'hammer'
  | 'star'
  | 'engulfing'
  | 'morning-star';

/** Grupos de la lista de Aprende: lo básico del gráfico y las formas de las velas. */
export type LessonGroup = 'basico' | 'velas';

export const LESSON_GROUPS: readonly { id: LessonGroup; title: string; summary: string }[] = [
  { id: 'basico', title: 'Lo básico', summary: 'Cómo leer el gráfico y sus indicadores.' },
  { id: 'velas', title: 'Leer velas', summary: 'Qué forma tiene cada vela y qué se suele decir de ella.' },
];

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
  /** Sin grupo: «Lo básico». */
  group?: LessonGroup;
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
        {
          text: 'El precio subió mucho, pero luego bajó parte de lo subido, y aun así cerró por encima de donde empezó.',
          correct: true,
          why: 'Eso es: la mecha marca el máximo que tocó, y el color dice que cerró más alto que la apertura.',
        },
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
        {
          text: 'Nada: si baja en 1 minuto, bajará también en el diario.',
          why: 'No necesariamente: lo que en 1 minuto parece enorme muchas veces apenas se nota en el diario.',
        },
        {
          text: 'Velas de 1 minuto todavía más cerca.',
          why: 'Más cerca hay todavía más ruido: no ayuda a ver el contexto.',
        },
        {
          text: 'El gráfico con velas de 1 día, para ver si es algo grande o un movimiento pequeño.',
          correct: true,
          why: 'Eso es: cambiar a una lupa más lejana enseña el tamaño real del movimiento.',
        },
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
        {
          text: 'Que es buen momento para comprar.',
          why: 'No: la app no da consejos, y una media no predice. Muchas veces el precio se da la vuelta poco después.',
        },
        {
          text: 'Que en las últimas velas ha predominado la subida.',
          correct: true,
          why: 'Eso es: describe lo que ha pasado, no lo que pasará.',
        },
        {
          text: 'Que el precio no puede bajar de la media.',
          why: 'Puede bajar en cualquier momento: la media no es un suelo.',
        },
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
        {
          text: 'Las bajadas han pesado mucho últimamente; a veces llega un rebote, pero muchas veces sigue bajando.',
          correct: true,
          why: 'Eso es: describe lo que ha pasado y es una pista débil de lo que puede pasar.',
        },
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
        {
          text: 'Que mucha gente compró y vendió mientras el precio bajaba.',
          correct: true,
          why: 'Eso es: el volumen mide actividad, no dirección.',
        },
        {
          text: 'Que hubo más vendedores que compradores.',
          why: 'En cada operación hay un comprador y un vendedor: siempre son los mismos.',
        },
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
        {
          text: 'Que es una oportunidad segura.',
          why: 'En los mercados no hay nada seguro: las señales fallan a menudo, incluso cuando coinciden.',
        },
        {
          text: 'Que el precio ha subido últimamente, y que eso no garantiza nada sobre lo que hará.',
          correct: true,
          why: 'Eso es: los indicadores describen el pasado reciente; el futuro sigue siendo incierto.',
        },
        {
          text: 'Que la app me recomienda comprar.',
          why: 'La app nunca recomienda: solo explica lo que dicen los indicadores.',
        },
      ],
    },
  },
  {
    id: 'cuerpo-mechas',
    group: 'velas',
    title: 'Cuerpo grande, cuerpo pequeño',
    summary: 'Qué cuenta el tamaño de una vela.',
    steps: [
      {
        title: 'Cuerpo grande: un lado mandó',
        text: 'Un cuerpo largo y con poca mecha quiere decir que el precio fue de un extremo al otro casi sin volver atrás: en ese rato, los que empujaban en esa dirección dominaron de principio a fin.',
        art: 'body-sizes',
        glossary: 'formas-vela',
      },
      {
        title: 'Cuerpo pequeño: tira y afloja',
        text: 'Si el cuerpo es pequeño, el precio terminó cerca de donde empezó aunque se moviera. Si además tiene mechas a los dos lados, se llama peonza: hubo pelea y nadie ganó claramente.',
        art: 'body-sizes',
      },
      {
        title: '¿Grande comparado con qué?',
        text: 'El tamaño se mide comparando con las velas de al lado: una vela "grande" en un día tranquilo puede ser normal en uno movido. Y una vela grande cuenta lo que pasó en ese rato, no lo que viene después.',
        art: 'timeframes',
        glossary: 'temporalidad',
      },
    ],
    quiz: {
      question:
        'Ves una vela con el cuerpo larguísimo, mucho más que las de alrededor, y casi sin mechas. ¿Qué cuenta?',
      options: [
        {
          text: 'Que seguirá igual de fuerte en la siguiente vela.',
          why: 'Cuenta lo que pasó en ese rato; la siguiente puede ir hacia cualquier lado.',
        },
        {
          text: 'Que en ese rato el precio fue en una dirección de principio a fin, casi sin volver atrás.',
          correct: true,
          why: 'Eso es: cuerpo largo y mechas cortas, un lado dominó todo el rato.',
        },
        {
          text: 'Que hubo mucha duda: el precio subió y bajó sin que ningún lado se impusiera.',
          why: 'Eso sería un cuerpo pequeño con mechas largas (una peonza): aquí un lado dominó.',
        },
      ],
    },
  },
  {
    id: 'doji',
    group: 'velas',
    title: 'Doji: cuando nadie gana',
    summary: 'La vela en forma de cruz y lo que (no) significa.',
    steps: [
      {
        title: 'Abrió y cerró casi igual',
        text: 'Un doji es una vela casi sin cuerpo: el precio subió y bajó, pero acabó prácticamente donde empezó. Parece una cruz. Cuenta un empate entre los que empujaban hacia arriba y hacia abajo.',
        art: 'doji',
        glossary: 'doji',
      },
      {
        title: 'Tres dojis con nombre',
        text: 'Con mechas largas a los dos lados: "patas largas", mucho movimiento y empate. Con la mecha larga solo abajo, "libélula": bajó mucho y volvió. Solo arriba, "lápida": subió mucho y volvió.',
        art: 'doji-types',
      },
      {
        title: 'Duda no es giro',
        text: 'Tras una subida o una bajada larga se suele decir que un doji avisa de que el empuje se cansa. Pero muchas veces el precio sigue igual después. Y si el precio va de lado, un doji no dice casi nada.',
        art: 'noise',
        glossary: 'formas-vela',
      },
    ],
    quiz: {
      question: 'Tras varios días subiendo aparece un doji. ¿Qué es lo más correcto?',
      options: [
        {
          text: 'Que el precio va a bajar seguro.',
          why: 'Nada es seguro: muchas veces, después de un doji, el precio sigue subiendo.',
        },
        { text: 'Que es un error de los datos.', why: 'Es una vela normal: simplemente cerró casi donde abrió.' },
        {
          text: 'Que en ese rato hubo un empate; a veces es una pausa antes de un cambio, pero a menudo no pasa nada.',
          correct: true,
          why: 'Eso es: cuenta una duda en ese rato, y es una pista débil de lo que vendrá.',
        },
      ],
    },
  },
  {
    id: 'martillo-estrella',
    group: 'velas',
    title: 'Martillo y estrella fugaz',
    summary: 'Mechas largas: el precio llegó lejos y no se quedó.',
    steps: [
      {
        title: 'El martillo: bajó y volvió',
        text: 'Cuerpo pequeño arriba y una mecha larga hacia abajo. Cuenta que el precio cayó mucho en ese rato pero volvió a subir antes de cerrar. Solo se le llama martillo si aparece después de una caída.',
        art: 'hammer',
        glossary: 'martillo',
      },
      {
        title: 'La estrella fugaz: subió y volvió',
        text: 'Es el martillo al revés: cuerpo pequeño abajo y mecha larga hacia arriba, después de una subida. El precio subió mucho en ese rato, pero no aguantó y volvió a bajar antes de cerrar.',
        art: 'star',
      },
      {
        title: 'El sitio lo es todo',
        text: 'La misma forma en otro sitio cambia de nombre (tras una subida, al martillo lo llaman "hombre colgado") o no significa nada. Se suele decir que avisan de un giro, pero muchas veces el precio sigue igual.',
        glossary: 'formas-vela',
      },
    ],
    quiz: {
      question:
        'Ves una vela con forma de martillo en un tramo en el que el precio va de lado, sin subir ni bajar. ¿Qué significa?',
      options: [
        {
          text: 'Que el precio va a subir con fuerza.',
          why: 'Ninguna forma garantiza nada, y aquí además falta la caída de antes.',
        },
        {
          text: 'Casi nada: solo se llama martillo tras una caída, y aun así falla a menudo.',
          correct: true,
          why: 'Eso es: sin la caída previa, esa mecha larga no cuenta nada especial.',
        },
        {
          text: 'Que va a bajar, porque es un hombre colgado.',
          why: 'El hombre colgado es esa forma después de una subida; aquí el precio iba de lado.',
        },
      ],
    },
  },
  {
    id: 'patrones',
    group: 'velas',
    title: 'Dos y tres velas juntas',
    summary: 'La envolvente y la estrella de la mañana, con sus límites.',
    steps: [
      {
        title: 'La envolvente',
        text: 'Una vela y, justo después, otra de color contrario cuyo cuerpo tapa entero el de la primera. Tras una bajada, una envolvente de subida cuenta que en ese rato el empuje hacia arriba le dio la vuelta al precio.',
        art: 'engulfing',
        glossary: 'envolvente',
      },
      {
        title: 'Tres velas: la estrella',
        text: 'Una vela grande, otra muy pequeña (la duda) y una tercera grande hacia el otro lado. Tras una bajada se llama estrella de la mañana; tras una subida, estrella de la tarde. Cuenta un cambio en tres pasos.',
        art: 'morning-star',
      },
      {
        title: 'Un patrón no es una orden',
        text: 'Varios estudios con datos reales no encontraron ventaja en operar con estos patrones una vez restados los costes. Sirven para leer lo que pasó, no para saber qué pasará. Esta app no da consejos.',
        art: 'noise',
        glossary: 'formas-vela',
      },
    ],
    quiz: {
      question: 'Tras varios días bajando aparece una envolvente de subida. ¿Qué conclusión es honesta?',
      options: [
        {
          text: 'Que en esas dos velas el precio pasó de bajar a subir con fuerza; puede ser un cambio, pero falla a menudo.',
          correct: true,
          why: 'Eso es: describe lo que pasó en esas velas, sin garantizar lo que vendrá.',
        },
        {
          text: 'Que ya ha tocado fondo y a partir de ahora sube.',
          why: 'Nadie lo sabe: muchas veces el precio vuelve a bajar poco después.',
        },
        {
          text: 'Que si aparece otra envolvente igual, ya es seguro.',
          why: 'Ni dos ni diez la hacen segura: siempre es una pista, nunca una garantía.',
        },
      ],
    },
  },
];

export function lessonGroup(l: Lesson): LessonGroup {
  return l.group ?? 'basico';
}

export function lessonById(id: string): Lesson | null {
  return LESSONS.find((l) => l.id === id) ?? null;
}
