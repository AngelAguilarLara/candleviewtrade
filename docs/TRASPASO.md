# Traspaso — dónde se quedó el trabajo y cómo seguir

> **Léelo primero** si retomas el proyecto en otra sesión u otro ordenador. Resume el estado, lo que iba a hacer a continuación, cómo trabajo y las trampas conocidas. El detalle cronológico está en [`PROGRESO.md`](PROGRESO.md) y el plan general en [`PLAN.md`](PLAN.md).
>
> Última actualización: 2026-12-09.

---

## 1. Estado en una frase

**Publicada el 2026-12-08** en **https://candleviewtrade.aguilarlara96.workers.dev**, protegida con **Cloudflare Access**.
- Cómo se publica: integración de Git de Cloudflare (Workers Builds), configurada por el usuario en el panel.
  - Proyecto `candleviewtrade`; build `npm run build`; deploy `npx wrangler deploy`.
  - **Cada fusión en `main` se publica sola** en 1–2 minutos. Las vistas previas de ramas están desactivadas.
  - Ya no hace falta `wrangler login` ni `npm run deploy`.
- Access:
  - Alcance «All traffic».
  - Políticas «Cloudflare account members» y **«Amigos»** (selector Emails). Los correos los gestiona el usuario en la pestaña Access del Worker › Manage access, o en Zero Trust › Access controls › Applications.
  - Entrada con **One-time PIN** (código por correo), activado en Integrations › Identity providers y en Login methods de la app. Hizo falta elegir el **plan Zero Trust Free** (0 €), que lo eligió el usuario.
  - Todo pide iniciar sesión (302 a `aguilarlara96.cloudflareaccess.com`), incluidos `sw.js`, el manifiesto y `/api/rss`.
  - Por eso el manifiesto va con `crossorigin="use-credentials"` (`useCredentials` de VitePWA).
- **Pendiente**:
  - comprobar que la duración de la sesión es larga (estaba en 24 h; mejor 1 mes);
  - ✅ instalada en el PC y el móvil del usuario (2026-12-08);
  - ✅ feeds del proxy en el cliente (rama `feat/noticias-proxy`).

### Lo siguiente que pidió el usuario (2026-12-08), en este orden
1. ✅ **Botones de periodo «Último mes» y «Todo»** (rama `feat/mes-y-toda-la-historia`; detalle en PROGRESO). Idea pendiente: escala logarítmica para «Todo».
2. ✅ **Dibujar techos y suelos** (líneas horizontales; rama `feat/dibujar-lineas`, detalle en PROGRESO).
   - ✅ **Líneas inclinadas** (2 puntos; rama `feat/lineas-tendencia`, detalle en PROGRESO, 2026-12-09).
   - **Pendiente**: arrastrar con el dedo; mover un extremo vela a vela (◀▶); avisos que sigan la línea inclinada; canales. Notas para hacerlas: anclar los puntos a índices lógicos fraccionarios a partir de los tiempos de las velas, nunca con aritmética de reloj (fines de semana y noches en bolsa/divisas doblarían la pendiente); los tiempos intradía del gráfico no son UTC (`toChart`); primitiva de serie (`attachPrimitive`) con `fancy-canvas` como dependencia explícita. Para arrastrar: lwc escucha touch/mouse aparte de pointer; iOS ignora cambiar `touch-action` en mitad del gesto.
3. ✅ **Más lecciones para leer velas** (pedido el 2026-12-08). Partido en 3 pasos por la crítica (detalle en PROGRESO):
   - ✅ paso 1, rama `feat/lecciones-velas`: 4 lecciones del grupo «Leer velas», dibujos y glosario;
   - ✅ paso 2, rama `feat/practica-formas-velas`: `src/core/candleShapes.ts` y práctica con la vela real dibujada (`CandleStrip`). Las formas van en `SignalReport.shapes`/`recent` (se calculan en `readSignals`, solo al cerrar vela);
   - ✅ paso 3, rama `feat/ejemplo-en-grafico`:
«Ver un ejemplo en el gráfico» (`focusCandle` + marcadores). Ver las notas de la crítica en PROGRESO antes de tocar `chartController.ts`.

   Lo que se pidió:
   - más clases y ejemplos de cómo interpretar las velas: formas de una vela (cuerpo, mechas, doji, martillo…) y patrones de 2–3 velas (envolvente…);
   - ejemplos sobre gráficos reales y práctica, como las micro-lecciones actuales;
   - siempre avisando de que fallan a menudo.

(Histórico) Al 2026-12-08 la app quedó **lista para publicarse en Cloudflare Workers** (rama `feat/cloudflare-y-tutorial`; ver la sección "Publicar en Cloudflare" más abajo). Falta que **el usuario cree su cuenta de Cloudflare** y haga `npx wrangler login`; después, `npm run deploy`. También existe **`docs/TUTORIAL.md`**, la guía para sus amigos, que se mantiene al día en cada PR (regla de `CLAUDE.md`).

### Publicar en Cloudflare (pasos)

**Lo hace el usuario** (Claude no crea cuentas ni escribe contraseñas):
1. Crear la cuenta gratis en dash.cloudflare.com (correo + contraseña; no pide tarjeta).
2. Al pedírselo, elegir el **subdominio de `workers.dev`**: neutro y para siempre, porque forma parte de la dirección. Queda `candleviewtrade.<subdominio>.workers.dev`.
3. En PowerShell, en la carpeta del proyecto: `npx wrangler login`. Abre el navegador y hay que pulsar "Allow".

**Lo hace Claude**:
1. `npm run deploy`: build y `wrangler deploy`.
2. Lista de comprobación tras publicar:
   - `curl -sI https://<dirección>/`, `/sw.js` y `/assets/<algo>.js`: cabeceras de `_headers`; `sw.js` con `max-age=0`.
   - `/api/rss?f=cincodias`: 200, JSON y `cf-cache-status`. `?f=nada`: 400. `/api/otra`: 404. Un POST: 405.
   - En la consola del navegador no hay errores de CSP, el service worker está activo y la app abre sin red (Edge sin ventana, sección 6).
   - Instalar en un Android y en un iPhone reales (que lo pruebe el usuario).
   - Si Cloudflare muestra un reto de "Browser Integrity Check" a la app, desactivarlo **para `/api/*`**, pidiendo permiso, porque es un ajuste de seguridad.
   - Revisar el tiempo de CPU del Worker en el panel (observability está activada): el límite gratis es de 10 ms por petición.
   - Poner la dirección en `docs/TUTORIAL.md` (sección "Abrir la app"), con una línea en "Novedades".
3. **Cloudflare Access: decidido (2026-12-08).** El usuario quiere que **solo entren las personas que él elija**.
   - Activarlo **justo después del primer `deploy`**: Settings › Domains & Routes › workers.dev › «Enable Cloudflare Access», con código por correo (one-time PIN). Es un ajuste de seguridad: lo pulsa el usuario y Claude le guía.
   - Los correos de los amigos los apunta él en la política. Claude no los necesita.
   - Plan gratis hasta 50 personas. No está confirmado si pide tarjeta: si la pide, hablarlo con el usuario antes.
   - Proteger también las URL de vista previa, si existen.
   - Después, comprobar que la PWA se instala con Access delante. El manifiesto puede necesitar `crossorigin="use-credentials"` en el `<link rel="manifest">`.
   - Elegir una duración de sesión larga (p. ej. 1 mes).
   - Actualizar el tutorial con el paso del correo y el código.

**Emergencia (una versión rota se queda en los móviles por el service worker)**: publicar un build con `VitePWA({ selfDestroying: true })`. El service worker se borra solo en cada móvil al abrir la app. Después se vuelve a la configuración normal.

**Siguiente PR, después de publicar**: usar en el cliente los feeds del proxy (`/api/rss`).
- Los hosts y el filtro de sección van por feed: hoy `RSS_HOSTS=['elpais.com']` e `isMarketNews` los descartarían.
- Cinco Días sigue directo.
- Actualizar el tutorial.

---

**Al 2026-12-07** (histórico):

**Al 2026-12-07**: la **revisión general** que pidió el usuario ("haz todo lo posible para que mejore y no haya errores") está **terminada y fusionada en `main`**. El plan está en `docs/investigacion/revision-general.md` y el detalle de cada bloque, en `PROGRESO.md`.

- A: fallos de datos y fechas (#16).
- D: carga por partes, CSP y actualizaciones de la PWA (#17).
- B: claridad para principiantes, con bienvenida, nombres llanos y "Quizá buscas" (#18).
- C: legibilidad y accesibilidad (#19).
- E1: "¿Es normal este movimiento?" (#20).
- E2: compartir el gráfico (#21).
- E3: mapa del día de cripto (#22).

326 tests. **Lo siguiente**:
- Noticias 2b (relevancia) y 2c («¿Qué es…?» en titulares) ya están en `main`. Lo que queda de noticias necesita la cuenta de Cloudflare (proxy para más medios) o está aplazado (sección 2).
- Probar en un móvil real el menú de compartir (no se puede en el panel del navegador).
- **Avisos de precio** con la app abierta: hechos (2026-12-07, ver `PROGRESO.md`). **Comparar criptomonedas**: hecho (2026-12-07). **Micro-lecciones**: hechas (2026-12-07), con **práctica sobre el gráfico abierto** (vela, tendencia, RSI, volumen; PR #31). Avisos con la app cerrada necesitarían un servidor (Cloudflare).
- Descartadas por acercarse a empujar a invertir: cartera de práctica y "¿y si hubiera invertido…?".

El párrafo y la tabla de abajo son históricos.

PR1–PR6b están **fusionadas en `main`** (siguiente: PR5b, ver 2): cripto en vivo, PWA sin conexión, estadísticas, y **acciones de EE. UU. y divisas con Twelve Data** (clave gratuita del usuario; 147 tests). Lo siguiente es la **PR6 "Explicado para todos"** (pedida por el usuario) y después la **PR5b** (precio al segundo con Finnhub).

| PR | Contenido | Estado |
|---|---|---|
| PR1 | BTC en vivo: gráfico de velas en tiempo real, reconexión, formato es-ES | ✅ `main` (#1) |
| PR2 | Mercados: búsqueda, favoritos con sparklines, pestañas móviles, 3 paneles en escritorio, histórico infinito, enlaces profundos | ✅ `main` (#2) |
| PR3 | Gráfico: 6 tipos, indicadores (Vol, EMA20, SMA50, BB, RSI, MACD), leyenda, Ajustes, tema claro/oscuro, paletas para daltonismo | ✅ `main` (#3) |
| PR4 | PWA instalable + caché IndexedDB + arranque sin conexión | ✅ `main` (#4) |
| PR4b | Panel de estadísticas 24 h (≥1200 px; hoja por debajo) + watchlist sin conexión | ✅ `main` |
| PR5 | Acciones de EE. UU./ETF y divisas con Twelve Data (clave del usuario, consultas repartidas, horario de mercado) | ✅ `main` |
| PR6 | "Explicado para todos": lectura educativa de indicadores con su porqué + "?" en los datos | ✅ `main` |
| PR6b | Ayudas "¿Qué es esto?" por toda la app + Ajustes › Aprende + volver a ver la bienvenida | ✅ `main` |
| PR5b | Precio al segundo de bolsa/divisas con Finnhub (segunda clave, opcional) | pendiente |
| PR5 | Acciones y forex (Twelve Data / Finnhub, con claves del usuario) | pendiente |

---

## 2. Lo siguiente que iba a hacer (en orden)

### ✅ PR6 fusionada (2026-12-02, noche)
Lectura educativa de indicadores ("Lectura y datos") + "?" en el panel. Detalle y revisión en `PROGRESO.md`.

### ✅ PR6b fusionada (2026-12-02, noche)
Ayudas apilables (`help` en el historial) fuera de las hojas, "?" en línea dentro, Ajustes › Aprende, aviso único, volumen relativo por duración en bolsa intradía. Detalle en `PROGRESO.md`. La rama `backup/pr6a-ayudas-capas` ya está aprovechada (se puede borrar).

### ✅ PR5b fusionada (2026-12-03): precio al segundo de acciones de EE. UU. con Finnhub (clave opcional)
Detalle en `PROGRESO.md`. **Verificado con las claves reales del usuario (3 dic)**: AAPL "En vivo" con Twelve Data · Finnhub. Siguen sin verificar: límite de 50 símbolos, misma clave en otro dispositivo, ETF y pre/post-market, códigos de condición `c`.

### ✅ Mejoras menores fusionadas (2026-12-04, PR #11)
Cambio en 7 días (cripto), franja compacta de datos en móvil, volúmenes "mil M", paletas según el tema, volumen y operaciones sin conexión, id de campo duplicado. Detalle en `PROGRESO.md`.

### ✅ PR5c fusionada (2026-12-04, PR #12): divisas al segundo con Finnhub (OANDA)
Comprobado con la clave real. Detalle, crítica y el fallo de "No data" al recargar en `PROGRESO.md`.

### ✅ Noticias v1 fusionada (2026-12-04, PR #13)
Sección plegada "Noticias" en "Lectura y datos":
- "Economía hoy", con el RSS de Cinco Días y El País filtrado por sección.
- Encima, los titulares que mencionan el activo.
- Para acciones de EE. UU. con clave, un bloque en inglés de Finnhub.

Detalle en `PROGRESO.md`. Sin hacer todavía: traducción, marcas en el gráfico, y más fuentes (Google News o GDELT), que necesitan un proxy, es decir, la cuenta de Cloudflare.

### Siguiente: mejoras de noticias
Investigadas y criticadas el 2026-12-04. El plan completo, en orden, está en [`investigacion/noticias-mejoras.md`](investigacion/noticias-mejoras.md). Ninguna de estas cuatro PR necesita cuentas nuevas.

1. ✅ **Noticias 2a: fuentes y arreglos** (2026-12-06; detalle en `PROGRESO.md`). Lo que sigue es la 2b, o "Próximos eventos" si se quiere llegar antes de la Fed del 9-dic.
   - Fuentes: quitar El País Economía (repite el 80 %) y añadir el feed de mercados-financieros de Cinco Días.
   - Mostrar solo noticias de las últimas 72 h y subir el límite a 25 etiquetas.
   - Que no reintente en cada montaje cuando no hay copia guardada.
   - Estados distintos para sin red, error y vacío.
   - Accesibilidad: botones de 44 px, texto de al menos 12 px y `motion-reduce` en el chevron.
   - Medir el tiempo del `DOMParser` antes de recortar `content:encoded`.
2. ✅ **Noticias 2b: relevancia** (2026-12-07; ver `PROGRESO.md`). Plan original:
   - Etiquetas por igualdad exacta, con una lista de etiquetas que nunca cuentan (índices…).
   - Diccionario ampliado solo con fixtures reales de 3 a 5 días.
   - Antes de empezar: guardar esos fixtures.
3. ✅ **Noticias 2c: chips de glosario** (2026-12-07; ver `PROGRESO.md`). Plan original, en los titulares ("¿Qué es la Fed?"):
   - Unos 12–15 términos inequívocos, como mucho un chip por titular, fuera del `<a>`.
   - Sección nueva "Economía" en el glosario.
4. ✅ **Próximos eventos (Fed y BCE)** (2026-12-06; ver `PROGRESO.md`). Lo que sigue es el plan original:
   - PR aparte y pronto: la Fed decide el 9-dic.
   - JSON estático con fuente y fecha de verificación.
   - **Verificar antes las fechas** en federalreserve.gov y en ecb.europa.eu.
   - Sin test que caduque.
   - IPC y empleo de EE. UU.: no incluirlos.

**Aplazado**: traducción (solo Chrome de escritorio), marcas en el gráfico (riesgo de falsa causalidad), Finnhub cripto en inglés, y Google News y más medios (necesitan el proxy).
**Descartado**: notificaciones, sentimiento, resumen del día.

### Otros pendientes
- **Cuenta de Cloudflare**: el usuario dijo que sí el 2026-12-08. Todo está preparado (sección 1); falta que cree la cuenta. Es lo que más desbloquea:
  - hosting HTTPS para la PWA en el móvil;
  - un proxy para Expansión, La Vanguardia, 20minutos, medios cripto en español y Google News.
  - **Preguntar antes de crear nada.** El Worker está esbozado en el documento de mejoras.
- ✅ (2026-12-07) La lectura ya no cuenta las velas provisionales (rellenos planos) como cerradas.
- Queda de los menores:
  - ✅ (2026-12-07) histórico hacia atrás de bolsa y divisas (1 consulta cada 1000 velas, sin tocar la reserva). **Probado con la clave real el 2026-12-08**: AAPL y EUR/USD en 1m, 1h y 1D.
  - cambio 7 d para bolsa y divisas.
- Probar los gestos en un móvil real (necesita HTTPS o la misma wifi).
- Festivos de NYSE: ya **no hay que renovarlos**, se calculan por regla desde el bloque A. Solo habría que añadir cierres extraordinarios (lutos nacionales) a `US_EXTRA_CLOSED`.
- **Renovar las fechas de la Fed** en `src/core/centralBanks.ts` antes de **sep 2027**: solo están hasta el 17-nov-2027. Las del BCE llegan a dic 2028. En desarrollo hay un aviso por consola cuando faltan 60 días; cuando se acaban, la sección se oculta sola.

### Después de la PR6

1. **PR6 "Explicado para todos"** con el ciclo de la sección 3 (requisito "Público" de `CLAUDE.md`): botón "¿Qué es esto?" en cada dato e indicador y un panel de señales técnicas (RSI, medias, MACD, Bollinger, volumen) que explique en llano qué indica cada una y por qué, con su fiabilidad limitada y el aviso de que no es asesoramiento financiero. Nunca "compra ya"/"vende ya".
2. **PR5b**: Finnhub (WS de operaciones → vela en vivo, segunda clave opcional con beneficio claro "precios al segundo"). Comprobar antes con una clave real: 1 conexión por clave, forex de OANDA en el WS gratis.
3. El usuario tiene que crear su cuenta gratuita de Twelve Data y pegar la clave (Ajustes › Bolsa y divisas). Claude **no** escribe claves reales: para probar se simulan las respuestas (script de Edge en la sección 6).
4. ~~Pendientes menores~~ ✅ (2026-12-04).

### Decisiones pendientes del usuario
- **Hosting HTTPS**: sin HTTPS no se puede instalar ni probar la PWA en el móvil, porque `http://IP-LAN` es un contexto inseguro. Opciones: Cloudflare Pages o Vercel (gratis, pero hay que crear una cuenta) o GitHub Pages (de pago con el repo privado). **Hay que preguntar antes de crear nada.**
- **Gestos táctiles** (pellizcar, pulsación larga): pendientes de probar en un móvil real.

### Qué aportó la PR5
- Ids por mercado: `BINANCE:BTCUSDT`, `US:AAPL`, `FX:EUR/USD` (ruta con la `/` codificada: `#/grafico/FX:EUR%2FUSD`). `appStore` v2 recuerda también el mercado.
- `src/data/stocks/`: `twelveData.ts` (cliente; la clave solo va a `api.twelvedata.com`; búsqueda sin clave), `quota.ts` (8/min, 800/día en localStorage, intervalo de sondeo según lo que queda), `stockFeed.ts` (caché → carga desde la última vela → sondeo de la vela actual; estados `delayed`/`closed`/`paused`; nunca "En vivo").
- `src/core/marketHours.ts`: horario de NYSE con festivos calculados por regla (sin caducidad) y divisas 24×5, cerradas el 25-dic y el 1-ene.
- `src/features/keys/ConnectKeyCard.tsx`: alta de la clave en 3 pasos (en el gráfico y en Ajustes).
- Búsqueda con chips Todo/Cripto/Acciones/Divisas.

### Qué aportó la PR4b
- `src/features/stats/StatsPanel.tsx`: rango 24 h con barra, actividad (volúmenes, operaciones, precio medio ponderado) y vela actual (cuenta atrás por reloj). A ≥1200 px es un panel fijo plegable (`S` o botón de la barra; `settingsStore.statsPanel`); por debajo, hoja (capa `stats`).
- El feed del gráfico usa `<sym>@ticker` (precio medio, volumen base, operaciones) y no deja que una foto REST vieja pise al WS.
- `src/data/watchCache.ts` + `markets.ts`: últimos precios y sparklines de los favoritos en IndexedDB (registro `watch`), pintados al arrancar con su hora y atenuados hasta el primer dato vivo. La watchlist reintenta conectar sola si arrancó sin red.
- `src/core/stats.ts`: fórmulas comunes (cambio 24 h, posición en el rango, cuenta atrás).

### Qué aportó la PR4
- `vite.config.ts`: `vite-plugin-pwa` 2.0 en modo `prompt`, manifest en español y precarga de la "carcasa" de la app. Se desactiva en los tests.
- Logo propio `public/logo.svg` (también es el favicon) e iconos generados con `npm run generate-pwa-assets` (configuración en `pwa-assets.config.ts`).
- `src/data/cache/db.ts`: IndexedDB con `idb`. Guarda series LRU (40 × 1500 velas) junto con el host de origen, los metadatos y la versión. Nunca lanza errores.
- `src/data/binance/catchUp.ts`: pone al día una serie pidiendo páginas hacia delante (`startTime`) sin perder el histórico.
- `src/data/binance/feed.ts` reescrito:
  - Orden de carga: caché → red → WebSocket.
  - Reintentos de 2 s hasta 30 s, e inmediato con el evento `online`.
  - No olvida el host si el fallo es de red.
- `src/chart/ChartView.tsx`: guarda en la caché cuando está al día, al cerrar cada vela, al ocultarse la página y al cambiar de símbolo.
- `src/app/pwa.tsx`: aviso de actualización persistente, instalación (`beforeinstallprompt` y guía de iOS) y `storage.persist()` solo si está instalada.

---

## 3. Cómo trabajo (método acordado con el usuario)

Las reglas permanentes están en [`../CLAUDE.md`](../CLAUDE.md). En la práctica, cada PR sigue este ciclo:

1. **Rama** `feat/prN-nombre`, creada desde `main` actualizado.
2. **Investigación en paralelo con subagentes** `general-purpose` (sonnet): uno técnico (APIs y librerías, con versiones verificadas en npm) y otro de UX/diseño. Sus resúmenes se guardan en `docs/investigacion/*.md`.
3. **Crítico** `Plan` (opus) sobre una propuesta concreta. Sus decisiones (qué arreglar y qué recortar a otra PR) se apuntan en `PROGRESO.md` antes de programar.
4. **Implementación**:
   - Primero la lógica pura con tests (Vitest).
   - Después la integración y la interfaz.
   - Tipos y tests en verde en cada paso.
5. **Prueba en el navegador** (panel de navegador de Claude):
   - Escritorio y móvil (375×812).
   - Consola sin errores.
   - Probar los casos límite, no solo el camino feliz.
6. **Revisión de código** con un agente `general-purpose` (opus) que busca solo fallos reales. Aplicar todo lo que encuentre y volver a comprobarlo en el navegador.
7. **PR y fusión** las hago yo sin pedir permiso (requisito del usuario), con build y tests en verde. El cuerpo de la PR se pasa con `--body-file`, porque en PowerShell 5.1 `--body` rompe las comillas.
8. **Registro**: `PROGRESO.md` se actualiza sobre la marcha, no al final.

Otras reglas:
- **Instalaciones**: lo estándar (paquetes npm, herramientas de desarrollo) lo instalo sin preguntar. Lo delicado (cuentas, servicios de pago, claves de API, cambios de seguridad) requiere **permiso previo**.
- **Diseño original**: no copiar la marca ni el aspecto de otras apps (TradingView, Binance…).
- Interfaz y documentación **en español**.
- **lightweight-charts**: mantener `attributionLogo: true` y la atribución a TradingView en Ajustes › Acerca de (licencia Apache-2.0).

---

## 4. Arquitectura (resumen)

```
src/
  app/        router (hash + capas en el historial), theme, pwa
  core/       tipos, formato es-ES, tiempo/huso, búsqueda, rutas, indicadores, sparkline (puro, sin React)
  data/       binance/ (hosts, rest, feed, watchFeed, catálogo+worker, catchUp), cache/db.ts, markets.ts, socket/
  chart/      chartController.ts (ÚNICO módulo que toca lightweight-charts), ChartView, ChartLegend, indicatorEngine
  state/      appStore, watchlistStore, settingsStore (Zustand persistido), liveMarket y marketBoard (fuera de React, rAF)
  features/   header, timeframes, watchlist, search, chartTools, settings, nav
  ui/         Sheet, toast, hooks
  styles/     tokens.css (ÚNICA fuente de colores: tema y paletas) + app.css (Tailwind 4)
```

Ideas clave:
- Rutas con hash: `#/mercados`, `#/grafico/BINANCE:BTCUSDT?tf=1h` y `#/ajustes`. La ruta es la fuente de verdad del símbolo y la temporalidad.
- Los datos en vivo nunca pasan por React en cada tick: se agrupan y se pintan una vez por fotograma.
- En el controlador del gráfico, `data[i]`, `times[i]` y los indicadores comparten índice con el índice lógico de lwc. El mapa de tiempos UTC → local corrige el cambio de hora.

---

## 5. Arrancar en otro ordenador

Requisitos: Git, **Node.js LTS**, GitHub CLI (`gh`, con sesión iniciada) y Claude Code.

```powershell
git clone https://github.com/AngelAguilarLara/candleviewtrade.git
cd candleviewtrade
npm install
npm test
npm run dev
```

Si `npm` no se reconoce: `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor en http://localhost:5173 (con `--host`, accesible desde el móvil en la misma red) |
| `npm test` | Tests (Vitest) |
| `npm run build` | Tipos + build de producción, incluido el service worker |
| `npm run preview` | Sirve `dist/` para probar la PWA real |
| `npm run generate-pwa-assets` | Regenera los iconos desde `public/logo.svg` |

Después, en Claude Code, basta con decir "sigue con el proyecto". `CLAUDE.md` le indica que lea este archivo y `PROGRESO.md`.

---

## 6. Trampas conocidas

- **Antes de crear una rama, mira `git branch -r` y `gh pr list`**: la PR6 se empezó en paralelo en dos ordenadores porque la rama remota no salía en el `TRASPASO.md` de `main` (lo rehecho quedó en `backup/pr6a-ayudas-capas`).
- **Tras simular datos en el navegador, borra también la caché IndexedDB (`cvt-cache`)**, no solo localStorage: si no, la app mezcla velas falsas con las reales (pasó con AAPL el 3 dic).
- **Panel de navegador de Claude oculto**: `requestAnimationFrame` no se dispara (la app no pinta lo que llega en vivo; las capturas sí fuerzan el pintado) y el gráfico puede quedarse con ancho 0. El encuadre inicial ya espera a tener ancho.
- **Servidor de Vite colgado** tras cambiar de rama (404 o CSS sin estilos): reiniciarlo.
- **El panel de navegador de Claude no admite service workers** (falla el registro aunque `/sw.js` dé 200). Para probar la PWA real: `vite preview` (:4173) + **Edge sin ventana con `puppeteer-core`** instalado en una carpeta temporal (no en el repo); `page.setOfflineMode(true)` para "sin red" y `Page.getInstallabilityErrors` (CDP) para la instalabilidad. Para el aviso de versión nueva hay que hacer el build nuevo **con la página abierta** y llamar a `registration.update()`.
- **Probar bolsa sin clave real**: Edge sin ventana con `page.setRequestInterception(true)` respondiendo a `api.twelvedata.com` (`/api_usage`, `/time_series`, `/quote`) con datos simulados y una clave inventada; `/symbol_search` se deja pasar (no usa clave). Twelve Data tiene una clave pública `demo` (solo AAPL, EUR/USD…) útil con `curl` para ver formatos.
- **`preview_start` de Claude** no encuentra `.claude/launch.json`. Arrancar Vite en segundo plano (`node node_modules/vite/bin/vite.js --host --port 5173`) y abrir la URL.
- **jsdom** comparte el historial entre tests: medir `history.length` relativo, no absoluto.
- **lightweight-charts 5.3**:
  - `removeSeries` borra un panel vacío, por eso el panel 0 lleva `setPreserveEmptyPane(true)`.
  - `localization.priceFormatter` se aplica a todas las escalas, así que se usa un `priceFormat` personalizado por serie.
- **`npm audit`**: hay 4 avisos moderados de glob/minimatch dentro de `workbox-build`. Solo afectan al build y están aceptados.
- **`window.__cvt`** (solo en dev) expone el controlador del gráfico para depurar.
- **El panel de navegador de Claude puede perder su almacenamiento** (claves, favoritos, ajustes) entre días o al reiniciarse la app de Claude (pasó el 4 dic). Antes de probar con claves reales, comprueba `localStorage['cvt:keys']` (solo si existe, nunca su valor) y, si falta, pide al usuario que las vuelva a pegar.
- **Cambiar el hash con `navigate` no recarga la página**: el feed sigue siendo el de antes. Para probar código nuevo del feed, usa `location.reload()`.
- **Prettier no está configurado** en el repo: no lo pases (reformatea archivos enteros).
- **Temporalidades en la dirección, en minúsculas**: `1m 5m 15m 1h 4h 1d 1w`. `tf=1D` se ignora en silencio y se queda la de antes.
- **Wrangler: el módulo principal del Worker (`worker/index.ts`) solo puede exportar el manejador.** Cualquier otra exportación con nombre se toma como punto de entrada y `wrangler dev` falla con "Incorrect type for map entry". La lógica va en `worker/proxy.ts`.
- **La CSP del build (`script-src 'self'`) bloquea cualquier `<script>` en línea de `index.html`**, sin que se note en `npm run dev`, que no lleva CSP. Los scripts van en `public/`.
- **Probar el Worker en local**: `npm run cf:dev` (build + `wrangler dev`, sin cuenta) en http://127.0.0.1:8787. Para pararlo: los procesos `node` con `wrangler` en la línea de comandos y `workerd`.
- **Twelve Data da velas de divisas con el mercado cerrado** (fin de semana, 25-dic, 1-ene). Desde el 2026-12-08 se quitan con `fxTradingCandles` (`core/marketHours.ts`), al recibirlas y al leer la caché. Las semanales se quedan como vienen.
