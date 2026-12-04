# Investigación: mejoras de "Noticias" (2026-12-04, tras la v1 de la PR #13)

Hecha con tres agentes `general-purpose`/sonnet en paralelo (fuentes, técnica y UX) y la crítica de un agente `Plan`/opus, que comprobó los feeds en directo.
[V] = comprobado; [?] = sin confirmar. La primera investigación está en [`noticias.md`](noticias.md).

## Plan acordado (orden de PRs)

Las cuatro primeras no necesitan cuentas nuevas.

### 1. Noticias 2a: fuentes y arreglos
PR pequeña y de poco riesgo. **Es la siguiente.**

- **Fuentes**:
  - Quitar el feed de El País Economía: 33 de sus 41 titulares ya salen en la portada de Cinco Días, pesa 148 KB y trae noticias de hasta 10 días (24-nov) [V].
  - Añadir `https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/section/mercados-financieros/portada`: 29 titulares de bolsa y cripto, CORS `*`, unos 10 que no están en la portada [V].
  - Revisar los textos que nombran "El País": el pie de la sección y la ficha `noticias` del glosario.
- **Tope de antigüedad al mostrar**: 72 h.
- **Límite de etiquetas**: subirlo de 12 a 25 en `parseRss`. Las crónicas de bolsa traen unas 17 [V].
- **`loadSource`**:
  - Cuando falla la red y no hay copia, guardar también `failedAt`. Hoy reintenta en cada montaje.
  - Cargar la primera vez aunque la pestaña esté oculta (`useNews`).
- **`timeAgo`**: renovarlo cada minuto, solo con la sección abierta.
- **Estados**: distinguir sin red (`navigator.onLine`), error de un medio y vacío.
- **Accesibilidad**: "Ver más" a 44 px (hoy `min-h-10`), texto de al menos 12 px (hoy `text-[11px]`), `motion-reduce:transition-none` en el chevron y revisar el contraste de `text-muted`.
- **Rendimiento**: la portada pesa 291 KB por los `content:encoded` [V]. Antes de recortarlos con una regex, **medir** `DOMParser` con la CPU ralentizada en DevTools: si son pocos ms, no compensa la fragilidad.
- **Fixtures reales** de los dos feeds para los tests.

### 2. Noticias 2b: relevancia
- **Etiquetas `<category>` por igualdad exacta normalizada**, separadas de los titulares (que siguen por palabra entera, `hasTerm`). Hoy `mentions()` junta titular y etiquetas en un solo texto.
- **Lista de etiquetas que nunca cuentan**: índices (IBEX 35, NASDAQ, S&P 500, Dow Jones), "Mercados financieros", "Bolsa", Brent… Salen en todas las crónicas [V].
- **Alias de etiqueta**: "Nvidia Corporation" → NVDA, etc.
- **Ampliar el diccionario solo con lo que aparezca de verdad** en fixtures guardados de 3 a 5 días. La prensa española casi no nombra empresas de EE. UU.; cada alias inventado es un falso positivo y más mantenimiento.
- **Ojo con las etiquetas**: no garantizan el tema. "Criptomonedas" apareció en una noticia sobre los deberes del nuevo Gobierno [V].
- **Tests de falsos positivos**: Meta, Visa, Target, Block, "oro", "euro".
- **Antes de empezar**: guardar los fixtures de varios días. Si Cinco Días apenas etiqueta empresas de EE. UU., esta PR se reduce mucho.

### 3. Noticias 2c: chips de glosario en los titulares
Es la mejora de UX de mayor impacto: convierte las noticias en aprendizaje.
- **Términos**: unos 12–15 nuevos en `glossary.ts`, solo **frases inequívocas**: Reserva Federal / Fed, BCE, tipos de interés, IPC, PIB, aranceles, OPEP, recesión…
- **Fuera, o solo con contexto**: "resultados" (electorales), "bonos" (bono social), dividendo, ETF, "inflación" a secas.
- **Glosario**:
  - Una sección nueva, "Economía", en `GLOSSARY_SECTIONS`.
  - Ajustar `whatIs` para que concuerde con "la Fed", "el BCE", "los aranceles".
- **Diseño**:
  - Como mucho **un chip por titular**: "¿Qué es la Fed?".
  - Va **fuera del `<a>`**, nunca un control dentro de un enlace, así que hay que rehacer `NewsList`.
  - Test de falsos positivos sobre fixtures reales.
- **Depende de la 2b**: las dos tocan el marcado de la lista.
- **Texto largo para la ayuda "noticias"** (propuesta de UX): "A veces una noticia cambia lo que la gente cree que valdrá algo, y entonces compra o vende más. Pero muchas veces el precio ya se había movido antes de que la leyeras, porque otros se enteraron antes. Además, una misma noticia puede subir un precio un día y bajarlo otro. Que el precio se mueva a la vez que una noticia no prueba que sea la causa."

### 4. Próximos eventos (Fed y BCE)
PR aparte y pronta: la Fed decide el 9-dic.
- **Datos**:
  - JSON estático. Cada evento lleva `fuente` (URL oficial) y `verificado` (fecha).
  - La fecha es la de la **decisión**: el segundo día de la reunión de la Fed.
  - La hora va en la zona horaria del usuario: FOMC a las 14:00 de Nueva York, BCE a las 14:15 de Fráncfort.
- **Texto descriptivo, nunca de acción**: "Ese día se anuncian los tipos de interés; el precio suele moverse más de lo normal, y nadie sabe hacia dónde." Nada de cuenta atrás, previsiones ni consenso. Nada de "volatilidad" sin su chip.
- **Caducidad**:
  - **Sin test que caduque**: pondría en rojo PRs ajenas, y aquí solo se fusiona con todo en verde.
  - La sección se oculta sola cuando no quedan fechas futuras.
  - Aviso en `TRASPASO.md`. Como mucho, un `console.warn` en desarrollo cuando falten menos de 60 días.
- **Fechas encontradas**. **Hay que verificarlas otra vez en las webs oficiales antes de programar.**

| Banco central | Diciembre de 2026 | 2027 | Estado |
|---|---|---|---|
| Fed (FOMC, decisión el segundo día) | 8–9 dic [?] | 26–27 ene, 16–17 mar, 27–28 abr, 8–9 jun, 27–28 jul, 14–15 sep, 26–27 oct, 16–17 nov | 2027 [V]; la Fed avisa de que cada fecha es provisional hasta la reunión anterior |
| BCE (decisión) | 17 dic [V] | 4 feb, 18 mar, 29 abr, 10 jun, 22 jul, 9 sep, 28 oct, 16 dic | [V]; confirmar que el calendario de 2027 está publicado oficialmente y no es una previsión |

- **IPC y empleo de EE. UU. (BLS): no incluirlos.** bls.gov da 403 a curl y las fechas encontradas se contradicen.

### 5. Pregunta pendiente al usuario: cuenta de Cloudflare
Es lo que más valor desbloquea.
- **Qué daría**:
  - Hosting HTTPS, para instalar y probar la PWA en el móvil.
  - Un proxy de noticias.
- **Plan gratuito de Workers** [V, documentación oficial]: 100.000 peticiones al día, 10 ms de CPU por petición, 50 subpeticiones.
- **Worker mínimo**: lista blanca de URLs, `fetch(url, {cf:{cacheTtl:600, cacheEverything:true}})` y `Access-Control-Allow-Origin` fijado al dominio de la app. El XML se sigue leyendo en el navegador.
- **Pasos del usuario**: crear la cuenta gratuita, `wrangler login`. Claude escribiría el Worker y `wrangler.toml`.
- **Con el proxy entrarían, por orden de interés**:
  - Expansión (`e00-expansion.uecdn.es/rss/mercados.xml`, 52 titulares).
  - La Vanguardia economía (100).
  - 20minutos (46), elDiario (16), Europa Press (10).
  - CriptoNoticias, DiarioBitcoin y BeInCrypto (cripto en español).
  - Google News RSS: búsqueda por activo; enlaces ofuscados que redirigen; términos dudosos, aceptable para una app privada y no para una pública.
  - Todas responden 200 sin CORS [V].

## Aplazado
- **Traducción** (Translator API de Chrome):
  - Solo Chromium de escritorio, ≥138 [?], tras un clic y descargar el modelo; no hay en móvil.
  - Solo serviría para el bloque en inglés de Finnhub. Para un público que usa el móvil aporta poco.
  - Si se retoma: un botón "Traducir (automática)" y el titular original accesible.
- **Marcas de noticias en el gráfico**: riesgo de **falsa causalidad** (post hoc), quizá nunca. Si se hacen:
  - `createSeriesMarkers` (lightweight-charts 5.3) solo en `chartController.ts`, con tiempos desplazados (`toChart`).
  - Recrearlas al cambiar el tipo de serie.
  - Abrir con `subscribeClick` y `hoveredInfo.objectId`, con un popover de React (en táctil no hay hover).
  - Desactivadas por defecto y con color neutro.
- **Finnhub `/news?category=crypto`**: en inglés, 89 titulares. `forex` casi no trae nada.

## Descartado
- **Notificaciones**: sin backend no hay push real. Además empujan a operar por impulso.
- **Sentimiento, orden por "impacto", resumen del día, contadores, "última hora", rojo y verde.**
- **Fuentes**: El Confidencial (403), Cointelegraph ES (410), RTVE (404), y `press-releases` / `news-sentiment` de Finnhub (probablemente de pago).

## Fuentes de la investigación UX
- Barber y Odean: "Trading Is Hazardous to Your Wealth" (J. Finance, 2000) y "All That Glitters" (RFS, 2008). Los minoristas compran lo que les llama la atención, y operar más rinde peor.
- WCAG 2.2: tamaño de toque 2.5.8 (24 px, AA) y 2.5.5 (44 px, AAA).
- NN/g sobre acordeones en móvil.
- Las citas salen de la memoria del agente. **Verificar los enlaces antes de citarlas en la app.**
