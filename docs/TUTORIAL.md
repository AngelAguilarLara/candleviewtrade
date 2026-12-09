# CandleViewTrade: guía para empezar

Esta guía es para ti, que vas a usar CandleViewTrade por primera vez. No hace falta saber nada de bolsa ni de trading: está escrita para empezar desde cero. Si un paso no te sale, mira «Si algo no va bien», al final.

> **Importante.** CandleViewTrade es un **visor de precios para aprender**. No compra ni vende nada, no pide dinero y nada de lo que enseña es un consejo de inversión. Las «lecturas» de los gráficos explican lo que suelen indicar unas herramientas que se equivocan a menudo.

---

## 1. Qué es

Una app para ver cómo se mueven los precios de:

- **Criptomonedas** (bitcoin, ether, solana…): funciona nada más abrirla, sin cuentas.
- **Acciones y fondos de EE. UU.** (Apple, Nvidia, el S&P 500, oro…) y **divisas** (euro/dólar…): necesitan una **cuenta gratuita** en un proveedor de datos. Se hace en 2 minutos (paso 5).

Los precios se ven en **gráficos de velas**. Cada vela resume lo que hizo el precio en un rato: una hora, un día… La app explica cada cosa con un botón **«?»** o con el texto subrayado con ⓘ: tócalo siempre que algo no se entienda.

## 2. Abrirla

1. Abre esta dirección en el navegador del móvil: **Chrome** en Android o **Safari** en iPhone. En el ordenador vale cualquier navegador moderno.

   **https://candleviewtrade.aguilarlara96.workers.dev**

   No se la pases a nadie: la app es solo para las personas invitadas.
2. **Entrar con tu correo.** Antes de abrirse, sale una página de Cloudflare (el servicio que guarda la app) que pide tu correo:
   - escribe **el correo con el que te han invitado** y pulsa para que te manden el código;
   - te llega un correo de Cloudflare con un **código de 6 cifras**. Puede tardar unos minutos: espera y mira también en spam. Escríbelo en la página. El código caduca a los 10 minutos y sirve una sola vez;
   - si tu correo no está invitado, no te llega nada: pide que te añadan.

   No hay que hacerlo cada vez: te volverá a pedir el código de vez en cuando, cuando caduque la sesión.
3. La primera vez sale una **bienvenida** encima del gráfico que explica qué estás viendo. Léela y pulsa **«Entendido»**. Si quieres volver a verla: **Ajustes › Aprende › Volver a ver la bienvenida**.

## 3. Instalarla como una app (recomendado en el móvil)

Así tendrás un icono en la pantalla de inicio, se abrirá a pantalla completa y funcionará aunque te quedes sin conexión, con los últimos datos guardados.

- **Android (Chrome)**: abre la app, toca el menú **⋮** (arriba a la derecha) y elige **«Instalar app»** o **«Añadir a pantalla de inicio»**.
- **iPhone (Safari)**: toca el botón **Compartir** (el cuadrado con una flecha hacia arriba), baja y elige **«Añadir a pantalla de inicio»**.
- **Ordenador (Chrome o Edge)**: en la barra de direcciones aparece un icono de instalar; también está en el menú.

En el **iPhone**, la app instalada no comparte la sesión con Safari: la primera vez que la abras desde el icono te volverá a pedir el correo y el código.

Cuando haya una versión nueva, la app lo dirá con un aviso: **«Hay una versión nueva · Actualizar»**. Pulsa «Actualizar» cuando te venga bien.

## 4. Lo básico

Abajo, en el móvil, hay tres pestañas: **Mercados**, **Gráfico** y **Ajustes**. En un ordenador se ven las tres a la vez.

**En el gráfico:**
- **Arriba**, el mercado que estás mirando (toca el nombre para cambiar), su precio y cuánto ha cambiado hoy.
- **Debajo del nombre**, qué es exactamente. Por ejemplo, «Bitcoin · precio en dólares digitales (USDT)» o «Cuántos dólares vale 1 euro».
- **Las velas**:
  - el color dice si en ese rato el precio **subió** o **bajó**;
  - el cuerpo va del precio con el que **abrió** al precio con el que **cerró**;
  - las líneas finas marcan el **máximo** y el **mínimo**.
  - Toca una vela (o pasa el ratón) para ver sus números.
- **La fila 1m · 5m · 15m · 1h · 4h · 1D · 1 sem** elige cuánto tiempo resume cada vela: un minuto, una hora, un día, una semana… Es como una lupa: 1m para ver lo que pasa ahora mismo, 1D o 1 sem para ver meses o años.
- **«Mes» y «Todo»** (a la derecha de esa fila; en el ordenador pone «Último mes») encuadran el gráfico de un toque: **Mes** enseña las últimas cuatro semanas con una vela por día, y **Todo** enseña toda la historia del mercado desde que hay datos, con una vela por semana (Apple, por ejemplo, desde 1980). En «Todo» hay tantas velas que se ven como una línea, y los primeros años pueden parecer planos porque el precio era mucho más bajo: separa dos dedos sobre el gráfico (o usa la rueda del ratón) para acercarte. Si tocas el gráfico mientras se cargan los años antiguos, deja de encuadrar y te deja moverte a tu aire.
- **Moverte por el gráfico**: arrastra hacia los lados; pellizca (o usa la rueda del ratón) para acercar o alejar. Si arrastras hacia la izquierda, van apareciendo precios más antiguos. Para volver al presente, toca **«Ahora»**.
- **La píldora de estado** (arriba a la derecha) dice si los datos están al día:

  | Lo que pone | Qué significa |
  |---|---|
  | **En vivo** | El precio llega al momento. |
  | **Actualizado a las…** | Se consulta cada cierto tiempo (plan gratuito: no es al segundo). |
  | **Bolsa cerrada · abre…** o **Mercado de divisas cerrado · abre…** | Fuera de horario. Ves el último precio, y las horas están en tu hora local. |
  | **Sin conexión** | Ves lo último que se guardó. |
  | **En pausa · toca para seguir** | Se ha dejado de actualizar para no gastar las consultas gratuitas del día. Tócala para seguir. |

## 5. Ver acciones y divisas: tu cuenta gratuita

La cripto funciona sin nada. Para acciones, fondos y divisas hace falta una **clave gratuita** de Twelve Data. Una «clave» es una tira de letras y números que identifica tu cuenta.

1. Abre una acción o divisa, por ejemplo busca «Apple» o «euro». Saldrá la tarjeta **«Conecta tu cuenta gratuita para ver bolsa y divisas»**. También está en **Ajustes › Bolsa y divisas**.
2. Toca el enlace **twelvedata.com** y crea una cuenta gratis. No hay que pagar nada ni dar una tarjeta.
3. Entra en tu panel, en **«API Keys»**, y copia tu clave.
4. Vuelve a CandleViewTrade, pégala en el recuadro y pulsa **«Probar y guardar»**. Si es correcta, sale «Cuenta conectada».

**Opcional: precio al segundo.** Con otra clave gratuita, de **Finnhub**, las acciones y las divisas se actualizan al segundo mientras su mercado está abierto. Está en **Ajustes › Bolsa y divisas › Precio al segundo (opcional)**, con los pasos explicados.

**Sobre tus claves:**
- **Se guardan solo en tu móvil u ordenador**, en ese navegador. Si usas otro aparato o borras los datos del navegador, tendrás que volver a pegarlas. Guárdalas en un sitio seguro, por ejemplo en tus notas o en tu gestor de contraseñas.
- **Cada persona tiene que usar su propia clave.** No compartas la tuya: el plan gratuito da **800 consultas al día** por cuenta, y la app las reparte para que lleguen.
- La app solo envía la clave a la web de su proveedor (Twelve Data o Finnhub), nunca a otro sitio.

## 6. Encontrar y guardar mercados

- **Buscar**: en la pestaña **Mercados**, toca **«Buscar: bitcoin, Apple, oro, euro…»**.
  - Puedes escribir el nombre normal. Si buscas algo que la app no tiene tal cual (por ejemplo «oro» o «Ibex»), la sección **«Quizá buscas»** te lleva a lo más parecido.
  - Los filtros **Todo · Cripto · Acciones · Divisas** ayudan a acotar.
- **Guardar**: la **estrella ☆** junto al nombre del mercado lo añade a **«Mis mercados»**. Ahí verás de un vistazo el precio, el cambio de las últimas 24 horas y una minigráfica.
  - Puedes ordenar la lista por **«Mi orden»** o **«Por cambio»**.

## 7. Entender lo que ves: «Lectura y datos»

El botón **Lectura** (el icono de la bombilla en el móvil, o «Ver lectura» junto a los datos) abre un panel con cuatro partes:

- **Lectura**:
  - qué suelen indicar ahora mismo las herramientas del gráfico (tendencia, RSI, volumen…), en palabras llanas y con su porqué y, al tocar «¿Cuándo falla?», cuándo suele equivocarse;
  - **«¿Es normal este movimiento?»**, que compara la última vela con las anteriores: tranquilo, normal, grande o muy poco habitual.
  - **No son señales para comprar o vender**: estas herramientas fallan a menudo.
- **Datos**: lo más alto y lo más bajo de hoy, cuánto se ha negociado y, en cripto, el cambio en 7 días.
- **Anuncios**: los próximos días en que la **Reserva Federal (Fed)** de EE. UU. y el **Banco Central Europeo (BCE)** anuncian los tipos de interés. Esos días el precio suele moverse más de lo normal, y nadie sabe hacia dónde.
- **Noticias**: titulares de economía en español de Cinco Días, Expansión, La Vanguardia y 20minutos. Arriba salen los que hablan del mercado que estás mirando. Si alguna vez sale «Tu acceso a la app ha caducado», pulsa «Volver a entrar» y escribe otra vez tu correo y el código.
  - Algunos titulares llevan un **«¿Qué es…?»** («¿Qué es la Fed?») que explica la palabra difícil.
  - Una noticia puede influir en el precio, o no: muchas veces el precio ya se había movido antes de que saliera.

## 8. Más herramientas

- **Indicadores** (icono de línea): añade al gráfico medias, bandas de Bollinger, RSI, MACD y volumen. Cada uno tiene su «?».
- **Tipo de gráfico**: velas, línea, área, barras…
- **Líneas** (dos rayas y un lápiz, junto a «Indicadores»): para marcar **techos y suelos**, precios donde otras veces el precio se frenó.
  - Pulsa «Líneas» y toca el gráfico a la altura del precio que quieras marcar. Si tocas cerca del máximo o el mínimo de una vela, la línea se pega a él.
  - La app la llama **«Techo»** si está por encima del precio de ahora y **«Suelo»** si está por debajo; si el precio la cruza, cambia de nombre sola.
  - Toca una línea para elegirla. Con **▲ ▼** la subes o bajas un poco; con **«Mover»** y otro toque la llevas a otro sitio; **«Avísame aquí»** crea un aviso de precio en esa línea; **«Borrar»** la quita (y puedes **«Deshacer»**).
  - Se guardan en tu aparato, por mercado (hasta 10 en cada uno), y se ven con cualquier tamaño de vela. En el ordenador, **Supr** borra la elegida, las flechas la mueven y **Esc** cierra.
  - Son tu marca para ordenar lo que ves, no una señal: el precio las atraviesa a menudo.
  - **Líneas inclinadas**: en la barra de «Líneas» elige **«Inclinada»** y toca dos puntos del gráfico (por ejemplo, dos mínimos); se pegan a la vela más cercana. La línea sigue **punteada** hacia la derecha: es solo tu dibujo alargado, enseña por dónde pasaría ahora, no adónde irá el precio. Si te equivocas con el primer punto, **«Quitar punto»**.
  - Toca una inclinada para elegirla: la barra dice si **sube o baja**, por qué precio pasa ahora y cuánto va el precio por encima o por debajo. **«Mover inicio»** / **«Mover final»** y otro toque cambian un extremo; **«Borrar»** la quita. Cuentan para el máximo de 10 por mercado.
- **Compartir** (flecha hacia arriba, junto a la estrella): crea una imagen del gráfico para mandarla por WhatsApp u otra app.
- **Avisos de precio** (la campana):
  - escribe un precio y la app te avisa cuando llegue, con atajos de −5 % a +5 %;
  - **solo funciona con la app abierta** (en el ordenador también en otra pestaña; en el móvil, si la dejas en segundo plano, puede que no avise); en acciones y divisas, solo con su gráfico abierto;
  - si das permiso al navegador, también llega como notificación.
- **Mapa del día** (en Mercados): las 30 criptomonedas con más actividad, coloreadas según cuánto han subido o bajado hoy.
- **Comparar criptomonedas** (en Mercados): hasta 4 monedas en el mismo gráfico, todas empezando desde 0 %, para ver cuál se movió más en 1 día, 7 días, 30 días o 1 año.
- **Lecciones de 2 minutos** (Ajustes › Aprende):
  - **Lo básico**, 6 lecciones con dibujos y una pregunta al final: leer una vela, temporalidades, tendencia y medias, RSI, volumen, y por qué nadie acierta siempre;
  - **Leer velas**, 4 lecciones sobre las formas de las velas: cuerpo grande y cuerpo pequeño, el doji, el martillo y la estrella fugaz, y patrones de dos y tres velas (envolvente, estrella de la mañana). Explican qué cuenta cada forma y por qué fallan a menudo;
  - después de algunas puedes **practicar con el gráfico real**. En las de «Leer velas», la app busca una vela con esa forma en el mercado que tengas abierto, la dibuja y te pregunta qué forma tiene (si ahora no hay ninguna, no aparece el botón). Después de responder, **«📍 Verla en el gráfico»** te lleva al gráfico con esa vela marcada con una flecha y su nombre (la flecha se quita sola al rato).
  - Debajo está el **glosario** con todas las palabras explicadas.

## 9. Ajustes útiles

- **Apariencia › Tema**: oscuro, claro o el del sistema.
- **Apariencia › Colores de subida y bajada**: además de verde y rojo hay paletas para **daltonismo** (azul y naranja, turquesa y magenta).
- **Datos › Borrar caché local**: borra las velas guardadas si algo se ve raro. No borra tus mercados guardados ni tus claves.

## 10. Si algo no va bien

- **No me llega el código de entrada**: a veces tarda unos minutos. Espera, busca «cloudflare» en tu correo (también en spam) y vuelve a pedirlo. Si sigue sin llegar, es que tu correo no está invitado (o lo escribiste distinto): pide que te añadan.
- **Me vuelve a pedir el correo**: es normal de vez en cuando, cuando caduca la sesión. Repite el paso 2.
- **Sale «Tu acceso a la app ha caducado»**: pulsa «Volver a entrar», escribe tu correo y el código. Si en el iPhone el aviso sigue saliendo, abre la dirección de la app en Safari, entra allí con el código y vuelve a abrir la app desde el icono.
- **No veo acciones ni divisas, sale la tarjeta para conectar la cuenta**: falta tu clave de Twelve Data (paso 5). Si ya la pegaste y ha desaparecido, es que estás en otro navegador o se borraron sus datos: vuelve a pegarla.
- **«Esa clave no funciona»**: cópiala otra vez entera, sin espacios, desde el panel de Twelve Data.
- **«En pausa» o «Sin consultas hasta…»**: se han gastado las 800 consultas gratuitas del día. Mañana vuelve a funcionar; mientras, la cripto va con normalidad.
- **«Bolsa cerrada» o «Mercado de divisas cerrado»**:
  - la bolsa de EE. UU. abre de lunes a viernes de 15:30 a 22:00, hora de España, casi todo el año (unas semanas al cambiar la hora va una hora antes) y salvo festivos;
  - las divisas, de domingo noche a viernes noche;
  - la cripto no cierra nunca.
- **El gráfico no se mueve o se ve raro**: recarga la página. Si sigue igual, prueba **Ajustes › Datos › Borrar caché local**.
- **Sin conexión**: verás los últimos datos guardados, con su hora. En cuanto vuelva internet, se pone al día solo.
- **¿Cuesta algo?** No. La app es gratis y las cuentas de datos también.

---

## Novedades

Lo que ha ido cambiando, de lo más nuevo a lo más antiguo, para que sepas qué hay de nuevo cuando actualices.

- **9 dic 2026**: en **«Líneas»**, opción **«Inclinada»**: une dos puntos del gráfico con una línea (por ejemplo, dos mínimos) y mira por dónde pasaría ahora.
- **9 dic 2026**: en la práctica de «Leer velas», botón **«📍 Verla en el gráfico»**: te lleva a la vela real marcada en el gráfico.
- **9 dic 2026**: en las lecciones de «Leer velas», botón **«Practica con… ahora»**: la app dibuja una vela real del gráfico abierto (un doji, un martillo, una envolvente…) y te pregunta qué forma tiene.
- **9 dic 2026**: 4 lecciones nuevas en **Ajustes › Aprende › Leer velas**: qué cuentan las formas de las velas (doji, martillo, envolvente…), con dibujos y una pregunta al final. En el glosario, nueva sección «Formas de velas».
- **9 dic 2026**: botón **«Líneas»** para marcar techos y suelos en el gráfico (paso 8). En el móvil, «Lectura» se abre desde «Ver lectura», debajo de las temporalidades.
- **8 dic 2026**: botones **«Mes»** y **«Todo»** junto a las velas: ver el último mes o toda la historia de un mercado de un toque (paso 4).
- **8 dic 2026**: más medios en Noticias: además de Cinco Días, Expansión, La Vanguardia y 20minutos. Si tu acceso caduca, la app te avisa para volver a entrar.
- **8 dic 2026**: ¡la app ya está publicada! Se abre en su dirección de internet y se entra con tu correo y un código (paso 2). Solo pueden entrar las personas invitadas.
- **8 dic 2026**: en divisas ya no salen velas de fin de semana ni de Navidad o Año Nuevo, cuando el mercado está cerrado. En acciones y divisas, al arrastrar hacia la izquierda se cargan precios más antiguos.
- **7 dic 2026**:
  - lecciones de 2 minutos, con práctica sobre el gráfico real;
  - comparar criptomonedas, avisos de precio y mapa del día;
  - compartir el gráfico como imagen;
  - «¿Es normal este movimiento?»;
  - «¿Qué es…?» en los titulares de las noticias.
- **6 dic 2026**: anuncios de la Fed y del BCE, bienvenida para principiantes, nombres más claros, más contraste y botones más grandes.
- **4 dic 2026**: noticias de economía en español y precio al segundo en divisas.
- **2–3 dic 2026**:
  - acciones y divisas con cuenta gratuita, y precio al segundo con Finnhub;
  - lectura de los indicadores explicada, y ayudas «?» por toda la app;
  - instalable en el móvil y funcionamiento sin conexión.
- **1 dic 2026**: primera versión, con criptomonedas en vivo.
