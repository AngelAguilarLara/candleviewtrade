/**
 * Glosario en lenguaje llano para la gente que no sabe de bolsa (requisito "Público" de CLAUDE.md).
 * `short`: lo que cabe en el "?" (1-2 frases). `long`: la explicación completa del glosario.
 * Describe, nunca aconseja: nada de "compra" ni "vende".
 */
export interface GlossaryEntry {
  id: GlossaryId;
  term: string;
  short: string;
  long: string;
}

export type GlossaryId =
  | 'vela'
  | 'mecha'
  | 'apertura-cierre'
  | 'maximo-minimo'
  | 'volumen'
  | 'temporalidad'
  | 'techo-suelo'
  | 'linea-tendencia'
  | 'formas-vela'
  | 'doji'
  | 'martillo'
  | 'envolvente'
  | 'tendencia'
  | 'media-movil'
  | 'cruce-medias'
  | 'rsi'
  | 'sobrecompra'
  | 'macd'
  | 'bollinger'
  | 'senales'
  | 'cambio'
  | 'rango'
  | 'cierre-anterior'
  | 'precio-medio'
  | 'operaciones'
  | 'divisas'
  | 'retraso'
  | 'heikin-ashi'
  | 'velas-huecas'
  | 'tipos-grafico'
  | 'estado'
  | 'horario'
  | 'noticias'
  | 'banco-central'
  | 'tipos-interes'
  | 'usdt'
  | 'volatilidad'
  | 'fed'
  | 'bce'
  | 'ipc'
  | 'pib'
  | 'aranceles'
  | 'opep'
  | 'recesion'
  | 'prima-riesgo'
  | 'opa'
  | 'salida-bolsa'
  | 'wall-street'
  | 'ibex';

export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: 'vela',
    term: 'Vela',
    short:
      'Cada barra del gráfico resume lo que hizo el precio en un rato: dónde empezó, dónde acabó y hasta dónde llegó.',
    long:
      'Cada vela resume un periodo (por ejemplo, una hora). El cuerpo grueso va del precio al que empezó (apertura) al precio al que terminó (cierre). ' +
      'Si terminó más alto que empezó, se pinta con el color de subida; si terminó más bajo, con el de bajada. Las líneas finas (mechas) marcan el máximo y el mínimo.',
  },
  {
    id: 'mecha',
    term: 'Mecha',
    short: 'La línea fina por encima o por debajo de la vela: hasta dónde llegó el precio antes de darse la vuelta.',
    long:
      'Una mecha larga por arriba quiere decir que el precio llegó a subir bastante pero luego bajó antes de cerrar la vela. ' +
      'Una mecha larga por abajo, lo contrario: llegó a bajar mucho y luego se recuperó.',
  },
  {
    id: 'apertura-cierre',
    term: 'Apertura y cierre',
    short: 'El primer y el último precio de cada vela.',
    long: 'La apertura es el precio con el que empieza el periodo de la vela y el cierre, el último. Mientras la vela está en curso, su "cierre" es el precio de ahora mismo y va cambiando.',
  },
  {
    id: 'maximo-minimo',
    term: 'Máximo y mínimo',
    short: 'El precio más alto y el más bajo que se alcanzaron en ese periodo.',
    long: 'En una vela, el máximo y el mínimo son los extremos de sus mechas. En las estadísticas, son el precio más alto y el más bajo del día o de las últimas 24 horas.',
  },
  {
    id: 'volumen',
    term: 'Volumen',
    short: 'Cuánto se ha comprado y vendido en ese periodo. Más volumen = más actividad, no más acierto.',
    long:
      'Las barritas de abajo del gráfico son el volumen de cada vela: cuántas unidades cambiaron de manos. ' +
      'Un movimiento con mucho volumen suele considerarse más "serio" que uno con poco, pero no garantiza que continúe. En divisas no hay un volumen centralizado, por eso no se muestra.',
  },
  {
    id: 'formas-vela',
    term: 'Formas de velas',
    short:
      'Algunas velas tienen formas con nombre (doji, martillo…) según el tamaño de su cuerpo y de sus mechas. Cuentan cómo se movió el precio en ese rato.',
    long:
      'Se mira el cuerpo (de la apertura al cierre) y las mechas (hasta el máximo y el mínimo), siempre comparando con las velas de alrededor. ' +
      'Cada forma tiene su "historia" y en los libros se dice qué suele venir después, pero varios estudios con datos reales no encontraron ventaja en usarlas para operar. ' +
      'Sirven para leer lo que pasó. En velas muy cortas (1 o 5 minutos) salen a montones y casi nunca significan nada. Las lecciones de «Leer velas» (Ajustes › Aprende) las explican con dibujos.',
  },
  {
    id: 'doji',
    term: 'Doji',
    short:
      'Una vela casi sin cuerpo: abrió y cerró prácticamente al mismo precio. Parece una cruz y cuenta un empate en ese rato.',
    long:
      'Hay variantes según las mechas: de patas largas (mechas largas a los dos lados), libélula (mecha larga solo abajo) y lápida (solo arriba). ' +
      'Tras una subida o una bajada larga se suele decir que avisa de que el empuje se cansa, pero muchas veces el precio sigue en la misma dirección. Si el precio va de lado, apenas dice nada.',
  },
  {
    id: 'martillo',
    term: 'Martillo',
    short:
      'Vela de cuerpo pequeño arriba y mecha larga abajo, después de una caída: el precio bajó mucho en ese rato pero volvió a subir antes de cerrar.',
    long:
      'Su forma al revés (mecha larga arriba, tras una subida) se llama estrella fugaz. La misma forma del martillo tras una subida se llama hombre colgado, y la de la estrella tras una caída, martillo invertido: el nombre depende de dónde aparece. ' +
      'Se suele decir que avisan de un giro, pero fallan a menudo, sobre todo en velas cortas.',
  },
  {
    id: 'envolvente',
    term: 'Patrón envolvente',
    short: 'Dos velas: la segunda, de color contrario, tiene un cuerpo que tapa entero el de la primera.',
    long:
      'Tras una bajada, una envolvente de subida cuenta que en ese rato el empuje hacia arriba le dio la vuelta al precio; tras una subida, una de bajada cuenta lo contrario. ' +
      'Es de los patrones más estudiados y, una vez restados los costes, varios estudios no encontraron ventaja en operar con él. Es una forma de leer lo que pasó, no una señal.',
  },
  {
    id: 'techo-suelo',
    term: 'Techos y suelos',
    short:
      'Un suelo es un precio donde, otras veces, el precio dejó de bajar y rebotó; un techo, donde dejó de subir. Puedes marcarlos con el botón «Líneas».',
    long:
      'Mucha gente se fija en esos mismos precios, y por eso a veces el precio se frena o rebota al llegar a ellos. Pero no es una regla: a menudo los atraviesa sin pararse. ' +
      'Cuando el precio rompe un techo y sigue subiendo, ese techo suele pasar a verse como un suelo (y al revés): por eso la línea cambia de nombre sola. ' +
      'Las líneas son tu marca para ordenar lo que ves, no una señal ni una recomendación. Se guardan en este aparato, por mercado, y se ven igual con cualquier tamaño de vela.',
  },
  {
    id: 'linea-tendencia',
    term: 'Líneas inclinadas (de tendencia)',
    short:
      'Una línea que une dos puntos del gráfico, por ejemplo dos mínimos que van subiendo. Sirve para ver de un vistazo hacia dónde iba el precio. Se pone con «Líneas» → «Inclinada».',
    long:
      'Si unes dos mínimos y la línea sube, el precio venía haciendo mínimos cada vez más altos; si unes dos máximos y baja, cada vez más bajos. ' +
      'La parte punteada es solo tu línea alargada hacia la derecha: enseña por dónde pasaría ahora, no adónde irá el precio. ' +
      'El precio la cruza a menudo, y muchas veces no significa nada. Es tu dibujo para ordenar lo que ves, no una señal ni una recomendación. ' +
      'Se guarda en este aparato, por mercado, y se ve en cualquier tamaño de vela (en velas muy pequeñas puede empezar antes de lo cargado: desplázate a la izquierda).',
  },
  {
    id: 'temporalidad',
    term: 'Temporalidad',
    short: 'Lo que dura cada vela: 15m = 15 minutos, 1h = una hora, 1D = un día, 1 sem = una semana.',
    long:
      'Cambiar la temporalidad es como hacer zoom en el tiempo. En velas de 1 minuto se ve mucho "ruido" (movimientos pequeños sin importancia); en velas diarias o semanales se ve mejor la dirección general. ' +
      'Una misma moneda puede subir en velas de 1 hora y bajar en velas diarias a la vez. ' +
      'Los botones «Último mes» y «Todo» encuadran el gráfico de un toque: el último mes en velas de 1 día, o toda la historia del mercado (desde que hay datos) en velas semanales. En «Todo» caben tantas velas que se ven como una línea, y los primeros años pueden parecer planos porque el precio era mucho más bajo: amplía con los dedos o la rueda para ver detalle.',
  },
  {
    id: 'tendencia',
    term: 'Tendencia',
    short: 'La dirección general del precio: subiendo (alcista), bajando (bajista) o de lado (lateral).',
    long:
      'Alcista quiere decir que el precio va subiendo con el tiempo y bajista que va bajando. Lateral, que se mueve arriba y abajo sin ir a ningún sitio. ' +
      'Que haya tendencia no significa que vaya a seguir: las tendencias se acaban, y a menudo sin avisar.',
  },
  {
    id: 'media-movil',
    term: 'Media móvil',
    short: 'Una línea con el precio medio de las últimas velas. Suaviza los saltos y siempre va con retraso.',
    long:
      'La media rápida usa las últimas 20 velas y reacciona antes; la lenta usa 50 y se mueve menos. (En otras apps las verás como «EMA 20» y «SMA 50».) ' +
      'Si el precio va por encima de su media, ha estado subiendo últimamente; si va por debajo, bajando. Como mira hacia atrás, siempre llega tarde a los cambios.',
  },
  {
    id: 'cruce-medias',
    term: 'Cruce de medias',
    short: 'Cuando la media rápida (20) pasa por encima o por debajo de la lenta (50).',
    long:
      'Si la media rápida cruza hacia arriba a la lenta, el precio reciente sube más deprisa que el de antes: algunos lo leen como el inicio de una subida. Al revés, como el inicio de una bajada. ' +
      'Cuando el precio se mueve de lado, las medias se cruzan una y otra vez sin que pase nada: son falsas alarmas muy habituales.',
  },
  {
    id: 'rsi',
    term: 'RSI',
    short: 'Un número de 0 a 100 que mide si el precio ha subido o bajado con mucha fuerza últimamente.',
    long:
      'El RSI (índice de fuerza relativa) compara las subidas y las bajadas de las últimas 14 velas. Por encima de 70 se dice que hay "sobrecompra" (ha subido muy rápido); por debajo de 30, "sobreventa" (ha bajado muy rápido). ' +
      'A veces después viene una pausa o un rebote, pero en tendencias fuertes el RSI puede quedarse en esas zonas mucho tiempo mientras el precio sigue en la misma dirección.',
  },
  {
    id: 'sobrecompra',
    term: 'Sobrecompra y sobreventa',
    short: 'Cuando el precio ha subido (o bajado) tan rápido que algunos esperan una pausa. Puede durar mucho.',
    long: 'No quiere decir "caro" ni "barato": solo que el movimiento reciente ha sido muy rápido. En tendencias fuertes, la sobrecompra o la sobreventa pueden durar semanas.',
  },
  {
    id: 'macd',
    term: 'MACD',
    short: 'Compara una media rápida y una lenta para ver si el impulso del precio gana o pierde fuerza.',
    long:
      'El MACD son dos líneas y unas barras. Cuando la línea principal cruza hacia arriba a la de señal, el impulso se está volviendo a favor de la subida; hacia abajo, a favor de la bajada. ' +
      'Las barras muestran la distancia entre ambas: si crecen, el impulso se refuerza. Es lento y da muchas falsas alarmas cuando el precio va de lado.',
  },
  {
    id: 'bollinger',
    term: 'Bandas de Bollinger',
    short:
      'Dos líneas alrededor del precio que marcan su rango "normal". Se ensanchan cuando el precio se mueve mucho.',
    long:
      'Las bandas se dibujan a cierta distancia de la media de 20 velas, según cuánto se haya movido el precio. Salir de ellas es poco habitual, pero no quiere decir que el precio vaya a darse la vuelta: en tendencias fuertes puede ir "pegado" a una banda mucho tiempo. ' +
      'Cuando las bandas se estrechan mucho, el mercado está inusualmente tranquilo, y eso suele preceder a un movimiento fuerte, sin decir hacia dónde.',
  },
  {
    id: 'senales',
    term: 'Lectura de indicadores',
    short:
      'Un resumen de lo que dicen los indicadores, explicado. Es educativo: no predice el futuro y se equivoca a menudo.',
    long:
      'La app mira los indicadores más conocidos sobre las velas ya cerradas y explica en palabras qué suele interpretarse de cada uno, con sus límites. ' +
      'Los estudios muestran que estas lecturas aciertan poco más que el azar en muchos mercados. Sirven para entender el gráfico, no para decidir qué hacer con tu dinero.',
  },
  {
    id: 'cambio',
    term: 'Cambio',
    short:
      'Cuánto ha subido o bajado el precio: en cripto, en las últimas 24 horas; en bolsa, desde el cierre del día anterior.',
    long:
      'El número va en la moneda del precio y entre paréntesis en porcentaje. En cripto el mercado no cierra nunca, así que se compara con hace exactamente 24 horas. ' +
      'En bolsa y divisas se compara con el precio al que terminó la sesión anterior. ' +
      'En «Lectura y datos» de cripto verás también el cambio en 7 días: lo mismo, pero frente al precio de hace una semana.',
  },
  {
    id: 'rango',
    term: 'Rango',
    short:
      'Entre qué precios se ha movido en el periodo: la barra muestra dónde está ahora entre el mínimo y el máximo.',
    long: 'Si el punto está cerca del 100 %, el precio está cerca del máximo del periodo; si está cerca del 0 %, cerca del mínimo. Es una foto, no una previsión.',
  },
  {
    id: 'cierre-anterior',
    term: 'Cierre anterior',
    short: 'El precio al que terminó la sesión anterior. El cambio de "hoy" se mide desde aquí.',
    long: 'La bolsa de EE. UU. abre de 15:30 a 22:00 (hora de España, casi todo el año). El cierre anterior es el último precio de la sesión de ayer (o del viernes, si hoy es lunes).',
  },
  {
    id: 'precio-medio',
    term: 'Precio medio',
    short: 'El precio medio al que se ha negociado en 24 horas, dando más peso a donde hubo más compraventa.',
    long:
      'También se llama VWAP. Si el precio actual está por encima del medio, ahora se paga más que la media del día; si está por debajo, menos. ' +
      'No dice si algo es caro o barato, solo dónde está el precio respecto a lo que se ha pagado de media.',
  },
  {
    id: 'operaciones',
    term: 'Operaciones',
    short: 'Cuántas compraventas se han hecho en las últimas 24 horas.',
    long: 'Cada vez que alguien compra y otro vende cuenta como una operación. Muchas operaciones indican un mercado con mucha actividad.',
  },
  {
    id: 'usdt',
    term: 'USDT (dólar digital)',
    short:
      'Una criptomoneda que intenta valer siempre 1 dólar. Los precios de cripto se suelen dar en USDT: en la práctica, en dólares.',
    long:
      'La emite una empresa (Tether) que dice guardar un dólar de respaldo por cada USDT. No es exactamente un dólar: en momentos de pánico ' +
      'ha llegado a valer algo menos durante un tiempo. USDC es otra parecida. Si ves BTC/USDT, es el precio de 1 bitcoin en estos dólares digitales.',
  },
  {
    id: 'volatilidad',
    term: 'Movimiento normal (volatilidad)',
    short:
      'Cuánto suele moverse el precio de una vela a otra en este mercado. Sirve para saber si un movimiento es grande o del día a día.',
    long:
      'Cada mercado tiene su ritmo: una criptomoneda pequeña puede moverse un 5 % en una hora sin que pase nada raro, y una divisa casi nunca se mueve tanto. ' +
      'La app mira las últimas velas (unas 200) y compara el tamaño de la última con el de las anteriores. Solo compara tamaños: ' +
      'no sabe por qué se ha movido el precio ni si seguirá moviéndose en esa dirección.',
  },
  {
    id: 'divisas',
    term: 'Par de divisas',
    short: 'EUR/USD es cuántos dólares cuesta un euro. Si sube, el euro vale más frente al dólar.',
    long:
      'En divisas siempre se compara una moneda con otra. En EUR/USD, un precio de 1,08 quiere decir que 1 euro cuesta 1,08 dólares. ' +
      'El mercado de divisas abre de domingo por la noche a viernes por la noche (hora de España), sin parar entre semana, salvo el 25 de diciembre y el 1 de enero.',
  },
  {
    id: 'retraso',
    term: 'Datos con retraso',
    short:
      'En bolsa y divisas el precio se consulta cada cierto tiempo (no al segundo), para no gastar las consultas gratis.',
    long:
      'El plan gratuito da un número limitado de consultas al día, así que la app las reparte: el precio se actualiza cada uno o varios minutos. ' +
      'Las criptomonedas, en cambio, llegan en vivo al momento. Con una segunda clave gratuita (Finnhub, en Ajustes) las acciones de EE. UU. y las divisas también se mueven al segundo ' +
      '(en divisas, con el precio de un proveedor, OANDA: no hay una bolsa central).',
  },
  {
    id: 'heikin-ashi',
    term: 'Heikin-Ashi',
    short:
      'Velas "suavizadas" que mezclan cada vela con la anterior: se ve mejor la dirección, pero sus precios no son los reales.',
    long: 'Útiles para ver de un vistazo si hay tendencia. Sus aperturas, máximos, mínimos y cierres son calculados, no los precios reales a los que se negoció.',
  },
  {
    id: 'velas-huecas',
    term: 'Velas huecas',
    short: 'Como las velas normales, pero las de subida van vacías por dentro y las de bajada, rellenas.',
    long: 'La forma (hueca o rellena) dice si subió o bajó sin depender del color: útil si cuesta distinguir los colores. Muestran exactamente los mismos datos que las velas normales.',
  },
  {
    id: 'tipos-grafico',
    term: 'Tipos de gráfico',
    short:
      'Formas distintas de dibujar los mismos precios: las velas son las más completas y la línea, la más sencilla.',
    long:
      'Velas y barras muestran apertura, cierre, máximo y mínimo de cada periodo. Línea y área solo unen los precios de cierre. ' +
      'Heikin-Ashi y velas huecas son variantes para ver mejor las rachas. Cambiar el tipo no cambia los datos, solo cómo se ven.',
  },
  {
    id: 'estado',
    term: 'Estado de los datos',
    short:
      'Dice si lo que ves llega al momento, se actualiza cada cierto tiempo, está guardado o es de un mercado cerrado.',
    long:
      '"En vivo": llega al momento (criptomonedas, y acciones de EE. UU. y divisas si has puesto la clave opcional de Finnhub). ' +
      '"Actualizado a las…": se consulta cada cierto tiempo (bolsa y divisas). ' +
      '"Cerrado": el mercado no abre ahora y se muestra el último precio. "Sin conexión" o "datos de…": es lo último que se guardó en el dispositivo. ' +
      '"Conectando…" o "Reconectando…": la app está intentando (re)conectar sola. "En pausa" o "Sin consultas hasta…": en bolsa y divisas se han parado las consultas gratuitas ' +
      '(por inactividad o porque se acabaron las del día) y vuelven solas o al tocar. ' +
      '"No disponible": la fuente ya no tiene ese mercado (por ejemplo, lo han retirado): busca otro.',
  },
  {
    id: 'horario',
    term: 'Horario del mercado',
    short:
      'Las criptomonedas se negocian a todas horas; la bolsa de EE. UU., solo unas horas los días laborables; las divisas, de domingo por la noche a viernes por la noche.',
    long:
      'En hora española, la bolsa de EE. UU. abre normalmente de 15:30 a 22:00 (salvo festivos y algunas semanas al cambiar la hora) ' +
      'y las divisas, del domingo a las 23:00 al viernes a las 23:00. ' +
      'Fuera de horario el precio no cambia: la app lo marca como "Cerrado" y dice cuándo vuelve a abrir, en tu hora local.',
  },
  {
    id: 'noticias',
    term: 'Noticias',
    short: 'Titulares de economía de medios españoles, para tener contexto. No dicen si el precio va a subir o bajar.',
    long:
      'Son los titulares de los últimos 3 días de Cinco Días, Expansión, La Vanguardia y 20minutos (sin columnas de opinión). Si la misma noticia sale en varios medios, se ve una vez. Si alguno habla del mercado que estás viendo, sale arriba con una etiqueta ("Menciona Apple"). ' +
      'A veces una noticia cambia lo que la gente cree que valdrá algo, y entonces compra o vende más. Pero muchas veces el precio ya se había movido antes de que la leyeras, porque otros se enteraron antes. ' +
      'Además, una misma noticia puede subir un precio un día y bajarlo otro: que el precio se mueva a la vez que una noticia no prueba que sea la causa. ' +
      'Si un titular usa una palabra difícil (la Fed, el IPC, una opa…), debajo sale «¿Qué es…?» para explicarla. ' +
      'Al tocar un titular se abre la noticia en la web del medio. En las acciones de EE. UU., con la clave opcional de Finnhub, hay además noticias de esa empresa en inglés.',
  },
  {
    id: 'banco-central',
    term: 'Banco central',
    short:
      'El banco que decide los tipos de interés de una moneda: la Reserva Federal (Fed) para el dólar y el BCE para el euro.',
    long:
      'Se reúnen unas ocho veces al año y, al terminar, anuncian si suben, bajan o mantienen los tipos de interés. ' +
      'Esos días el precio de casi todo (acciones, divisas, criptomonedas) suele moverse más de lo normal, porque mucha gente cambia de idea a la vez. ' +
      'Nadie sabe de antemano hacia dónde: a veces el movimiento ocurre en los días anteriores y el día del anuncio pasa poco.',
  },
  {
    id: 'tipos-interes',
    term: 'Tipos de interés',
    short:
      'Lo que cuesta pedir dinero prestado. Los fija el banco central y afectan a hipotecas, ahorros y precios de casi todo.',
    long:
      'Si suben, pedir prestado sale más caro y ahorrar da más; si bajan, al revés. ' +
      'Por eso cambian lo que la gente está dispuesta a pagar por acciones, divisas o criptomonedas. ' +
      'Lo que mueve el precio no es tanto la decisión como la sorpresa: si era lo esperado, a veces apenas pasa nada.',
  },
  {
    id: 'fed',
    term: 'Reserva Federal (Fed)',
    short: 'El banco central de Estados Unidos: decide los tipos de interés del dólar.',
    long:
      'Su presidente es la cara más conocida de la economía mundial. Cuando la Fed sube o baja los tipos, o solo da a entender que lo hará, ' +
      'se suelen mover el dólar, la Bolsa de EE. UU. y también las criptomonedas. Se reúne unas ocho veces al año (ver "Próximos anuncios").',
  },
  {
    id: 'bce',
    term: 'BCE (Banco Central Europeo)',
    short: 'El banco central de los países del euro: decide los tipos de interés del euro.',
    long:
      'Tiene su sede en Fráncfort. Su objetivo principal es que los precios no suban demasiado (una inflación cercana al 2 % al año). ' +
      'Sus decisiones mueven el euro frente a otras monedas y las hipotecas a tipo variable en España.',
  },
  {
    id: 'ipc',
    term: 'IPC (inflación)',
    short: 'Cuánto han subido los precios de lo que compra una familia normal en un año. Es la cifra de la inflación.',
    long:
      'Se calcula con una "cesta" de cosas habituales: comida, luz, gasolina, alquiler… Si el IPC sale más alto de lo esperado, ' +
      'la gente piensa que el banco central subirá (o no bajará) los tipos de interés, y eso puede mover la Bolsa y las divisas.',
  },
  {
    id: 'pib',
    term: 'PIB',
    short: 'El valor de todo lo que produce un país en un periodo. Si crece, la economía va a más; si cae, a menos.',
    long:
      'Se publica cada trimestre. Dos trimestres seguidos cayendo se suele llamar recesión. ' +
      'Como el resto de datos, mueve los precios sobre todo cuando sorprende: si sale como se esperaba, a veces pasa poco.',
  },
  {
    id: 'aranceles',
    term: 'Aranceles',
    short: 'Impuestos que pone un país a lo que compra de fuera. Encarecen esos productos.',
    long:
      'Se usan para proteger a las empresas propias o para presionar a otro país. Cuando se anuncian, suelen bajar las acciones de las empresas que ' +
      'venden mucho fuera y moverse las monedas de los países afectados, porque cambian lo que se espera que ganen.',
  },
  {
    id: 'opep',
    term: 'OPEP',
    short:
      'El grupo de grandes países productores de petróleo (Arabia Saudí, entre otros). Pactan cuánto petróleo sacan.',
    long:
      'Si deciden producir menos, suele subir el precio del petróleo, y con él la gasolina y los costes de muchas empresas. ' +
      'A veces se habla de "OPEP+", que incluye además a otros países como Rusia.',
  },
  {
    id: 'recesion',
    term: 'Recesión',
    short: 'Cuando la economía de un país se hace más pequeña durante un tiempo: se produce y se vende menos.',
    long:
      'Una regla habitual es hablar de recesión tras dos trimestres seguidos con el PIB cayendo. ' +
      'El miedo a una recesión suele hacer bajar la Bolsa, pero también puede llevar a los bancos centrales a bajar los tipos de interés.',
  },
  {
    id: 'prima-riesgo',
    term: 'Prima de riesgo',
    short: 'Cuánto más interés paga un país que Alemania por pedir prestado a 10 años. Mide la confianza en su deuda.',
    long:
      'Se da en "puntos básicos": 100 puntos = un 1 % más de interés que Alemania. Si sube, los inversores ven más riesgo en ese país ' +
      'y le sale más caro financiarse; si baja, al revés.',
  },
  {
    id: 'opa',
    term: 'Opa',
    short:
      'Oferta para comprar la mayoría (o todas) las acciones de una empresa, a un precio fijado, a todos sus accionistas.',
    long:
      'Las siglas son de "oferta pública de adquisición". Suele ofrecer un precio por encima del de la Bolsa, así que la acción de la empresa ' +
      'comprada tiende a acercarse a ese precio en cuanto se anuncia. No siempre sale adelante.',
  },
  {
    id: 'salida-bolsa',
    term: 'Salida a Bolsa (OPV)',
    short: 'Cuando una empresa empieza a vender sus acciones en Bolsa por primera vez.',
    long:
      'También se llama OPV ("oferta pública de venta") o, en inglés, IPO. Los primeros días el precio suele moverse mucho, ' +
      'porque aún no hay historia y mucha gente compra o vende a la vez.',
  },
  {
    id: 'wall-street',
    term: 'Wall Street',
    short: 'La forma de llamar a la Bolsa de Nueva York y, en general, a la Bolsa de Estados Unidos.',
    long:
      'Es el nombre de la calle de Nueva York donde está la Bolsa. Cuando un titular dice que "Wall Street sube", ' +
      'suele referirse a sus índices principales: el S&P 500, el Nasdaq y el Dow Jones.',
  },
  {
    id: 'ibex',
    term: 'Ibex 35',
    short:
      'El índice de la Bolsa española: resume cómo van las 35 empresas con más peso (Santander, Inditex, Iberdrola…).',
    long:
      'Un índice es una media de muchas acciones: si el Ibex sube un 1 %, esas empresas, en conjunto, valen un 1 % más que el día anterior. ' +
      'Que suba el índice no quiere decir que suban todas.',
  },
];

/** Secciones de Ajustes › Aprende. */
export const GLOSSARY_SECTIONS: { title: string; ids: GlossaryId[] }[] = [
  {
    title: 'El gráfico',
    ids: [
      'vela',
      'mecha',
      'apertura-cierre',
      'maximo-minimo',
      'temporalidad',
      'techo-suelo',
      'linea-tendencia',
      'tipos-grafico',
      'heikin-ashi',
      'velas-huecas',
    ],
  },
  {
    title: 'Los datos',
    ids: [
      'volumen',
      'cambio',
      'volatilidad',
      'rango',
      'cierre-anterior',
      'precio-medio',
      'operaciones',
      'estado',
      'retraso',
      'horario',
      'divisas',
      'usdt',
      'noticias',
    ],
  },
  { title: 'Formas de velas', ids: ['formas-vela', 'doji', 'martillo', 'envolvente'] },
  {
    title: 'Indicadores',
    ids: ['tendencia', 'media-movil', 'cruce-medias', 'rsi', 'sobrecompra', 'macd', 'bollinger', 'senales'],
  },
  {
    title: 'Economía',
    ids: [
      'banco-central',
      'fed',
      'bce',
      'tipos-interes',
      'ipc',
      'pib',
      'recesion',
      'prima-riesgo',
      'aranceles',
      'opep',
    ],
  },
  { title: 'La Bolsa', ids: ['wall-street', 'ibex', 'opa', 'salida-bolsa'] },
];

const BY_ID = new Map(GLOSSARY.map((e) => [e.id, e]));

export function glossary(id: GlossaryId): GlossaryEntry {
  return BY_ID.get(id)!;
}

/** Búsqueda sin tildes ni mayúsculas en término y textos. */
export function searchGlossary(q: string): GlossaryEntry[] {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const n = norm(q.trim());
  if (!n) return [...GLOSSARY];
  const inTerm = GLOSSARY.filter((e) => norm(e.term).includes(n));
  const inText = GLOSSARY.filter((e) => !inTerm.includes(e) && norm(`${e.short} ${e.long}`).includes(n));
  return [...inTerm, ...inText];
}

/** Términos compuestos: la pregunta concuerda en género y número con cada parte. */
const QUESTION_OVERRIDES: Record<string, string> = {
  'Apertura y cierre': '¿Qué son la apertura y el cierre?',
  'Máximo y mínimo': '¿Qué son el máximo y el mínimo?',
  'Sobrecompra y sobreventa': '¿Qué son la sobrecompra y la sobreventa?',
  'Heikin-Ashi': '¿Qué es Heikin-Ashi?',
  'Velas huecas': '¿Qué son las velas huecas?',
  'Tipos de gráfico': '¿Qué tipos de gráfico hay?',
  'Banco central': '¿Qué es un banco central?',
  'Tipos de interés': '¿Qué son los tipos de interés?',
  'USDT (dólar digital)': '¿Qué es USDT?',
  'Reserva Federal (Fed)': '¿Qué es la Fed?',
  'BCE (Banco Central Europeo)': '¿Qué es el BCE?',
  'IPC (inflación)': '¿Qué es el IPC?',
  Aranceles: '¿Qué son los aranceles?',
  OPEP: '¿Qué es la OPEP?',
  Recesión: '¿Qué es una recesión?',
  'Prima de riesgo': '¿Qué es la prima de riesgo?',
  Opa: '¿Qué es una opa?',
  'Salida a Bolsa (OPV)': '¿Qué es salir a Bolsa?',
  'Wall Street': '¿Qué es Wall Street?',
  'Ibex 35': '¿Qué es el Ibex 35?',
  PIB: '¿Qué es el PIB?',
  'Movimiento normal (volatilidad)': '¿Qué es un movimiento normal?',
};

/**
 * "¿Qué es el RSI?", "¿Qué son las bandas de Bollinger?", "¿Qué es la media móvil?":
 * artículo y verbo concordados con el término (antes salía "¿Qué es las bandas…?").
 */
export function whatIs(term: string): string {
  const fixed = QUESTION_OVERRIDES[term];
  if (fixed) return fixed;
  const t = /^[A-Z]{2,}/.test(term) ? term : term.charAt(0).toLowerCase() + term.slice(1);
  if (/^(bandas|operaciones|noticias|formas)\b/.test(t)) return `¿Qué son las ${t}?`;
  if (/^(datos|techos)\b/.test(t)) return `¿Qué son los ${t}?`;
  if (/^(tendencia|media|vela|mecha|temporalidad|sobrecompra|lectura)\b/.test(t)) return `¿Qué es la ${t}?`;
  return `¿Qué es el ${t}?`;
}

export function isGlossaryId(x: string): x is GlossaryId {
  return BY_ID.has(x as GlossaryId);
}
