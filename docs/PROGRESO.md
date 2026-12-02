# Registro de progreso — CandleViewTrade

> Documento vivo para traspasos de sesión. **Para retomar, empieza por [`TRASPASO.md`](TRASPASO.md).** Se actualiza **durante** el trabajo. Lo más reciente arriba en "Estado actual"; el historial abajo en orden cronológico.

## Estado actual

- **Fase**: PR1–PR4 y PR4b fusionadas en `main` (PR4b: panel de estadísticas 24 h + watchlist sin conexión). Siguiente: **PR5** (acciones y forex).
- **Flujo de ramas**: rama `feat/...` por PR → `gh pr create --body-file` (en PowerShell 5.1 `--body` rompe las comillas) → `gh pr merge N --squash --delete-branch` → `git checkout main; git pull`.
- **Plan**: `docs/PLAN.md` (5 PRs). PR1 ✅ · PR2 ✅ Mercados · PR3 Potencia del gráfico · PR4 PWA y resiliencia · PR5 Acciones y forex.
- **Bloqueos**: ninguno. **Pregunta pendiente al usuario**: hosting HTTPS para probar en el móvil fuera de casa (GitHub Pages con repo privado requiere plan de pago; Cloudflare Pages / Vercel requieren cuenta). Mientras, `npm run dev` + IP local del PC desde el móvil en la misma wifi.

## Siguientes pasos

1. ~~Terminar PR4~~ ✅ (2026-12-02).
2. ~~PR4b~~ ✅ (2026-12-02). Recortado de ella: cambio 7 d, tira compacta en móvil, volumen base/operaciones en la watchlist sin conexión.
3. PR5 – Acciones y forex (ver `docs/PLAN.md`).
4. **Pregunta al usuario**: hosting HTTPS. Sin HTTPS no se puede probar la PWA (instalación, service worker, persistencia) en el móvil: `http://IP-LAN` es contexto inseguro.
5. Probar gestos en un móvil real.

## Notas técnicas para la próxima sesión

- El panel del navegador de Claude puede estar **oculto** → layout con ancho 0. El encuadre inicial del gráfico ya espera a tener ancho (ResizeObserver + rAF en `chartController.applyInitialRange`).
- En desarrollo, `window.__cvt` expone el `ChartController` para depurar (`__cvt.api.timeScale()`).
- `preview_start` de Claude busca `.claude/launch.json` en otra carpeta: arrancar el servidor con PowerShell en segundo plano (`node node_modules/vite/bin/vite.js --host --port 5173`) y abrir `http://localhost:5173` con `preview_start` por URL.
- Los gestos táctiles reales (pulsación larga, pellizco) no se pueden validar bien en el emulador: **pendiente probar en un móvil real**.

## Decisiones

| Fecha | Decisión | Motivo |
|---|---|---|
| 2026-12-01 | Web app PWA (instalable en móvil y PC) con Vite + React + TypeScript | Un solo código para móvil y PC; se puede empaquetar como app nativa más adelante |
| 2026-12-01 | Repo privado `candleviewtrade` | El usuario no indicó visibilidad; privado por defecto |
| 2026-12-01 | Gráfico con lightweight-charts 5.3 (Apache-2.0, **atribución a TradingView obligatoria**) | Ligera, rápida en vivo, gestos táctiles integrados. Plan B: KLineChart si hace falta dibujo |
| 2026-12-01 | Cripto: Binance sin clave, respaldo binance.vision → Binance.US | Gratis, CORS OK, WS de velas |
| 2026-12-01 | Acciones/forex: Twelve Data con clave propia del usuario (sondeo); Finnhub WS opcional | Mejor plan gratuito con CORS. Bolsa europea solo de pago |
| 2026-12-01 | Indicadores propios en TS, Zustand, Tailwind 4, vite-plugin-pwa, Vitest | Ver `docs/investigacion/stack-tecnico.md` |
| 2026-12-01 | UX: móvil con pestañas inferiores, escritorio con 3 paneles, dark-first, presets daltónicos | Ver `docs/investigacion/ux-diseno.md` |

## Historial

### 2026-12-01
- Creado el repo privado en GitHub con README y clonado en el Escritorio.
- Instalado Node.js LTS v26.14.0 con winget (el usuario eligió instalarlo frente a HTML/JS sin compilación).
- Requisitos del usuario guardados en `CLAUDE.md` (registro de traspaso, PRs y fusión por Claude, política de instalaciones, subagentes de investigación y debate).
- Lanzada la investigación en paralelo con 3 subagentes; informes guardados en `docs/investigacion/` (fuentes-datos, stack-tecnico, ux-diseno).
- Nuevo requisito del usuario: elegir bien tipo y modelo de cada subagente (tabla en `CLAUDE.md`).
- Lanzado el debate crítico con agente `Plan` (opus). Resultado en `docs/PLAN.md`: sin capa de gestos propia, aggTrade para inmediatez, sondeo de hosts, Twelve Data solo histórico + Finnhub vivo, 5 PRs.
- **PR1 construida**: Vite 8.4 + React 19.3 + TS 5.9.3 + Tailwind 4.3.5 + lightweight-charts 5.3 + Zustand 5.1 + Vitest 5.1.
  - `BinanceFeed`: histórico 1000 velas, WS combinado kline + aggTrade + miniTicker, fusión de operaciones en la vela actual, relleno de huecos al reconectar.
  - `ReconnectingSocket`: backoff exponencial con jitter, vigilante 15 s, reanudación en `visibilitychange`/`online`.
  - Hosts con sondeo (binance.com → binance.vision → binance.us), ganador 24 h en localStorage.
  - UI: cabecera con precio (destello), cambio 24 h ▲/▼, tira OHLC con la cruz, estado de conexión; chips de temporalidad (teclas 1–7); botón "Ahora"; esqueleto de carga; tarjeta de error con reintentar.
  - Tokens CSS claro/oscuro (sigue al sistema) mapeados a Tailwind con `@theme inline`; el gráfico lee los mismos tokens.
  - 33 tests (formatos es-ES, parseo Binance, fusión de operaciones, orden de respaldo, backoff y reconexión con temporizadores falsos). Build: 130 KB gzip de JS.
  - Bug encontrado y arreglado: con el contenedor a ancho 0 el encuadre inicial mostraba las 1000 velas.
- **Revisión de código** (agente general-purpose, opus): sin fallos graves; 10 mejoras aplicadas:
  - Eje en hora local real: tiempos intradía desplazados por el desfase de zona (`core/time.ts`) y formateados como UTC; diarias+ sin desplazar.
  - Cambio de hora (fin de horario de verano): dos horas UTC caen en la misma hora local → la segunda se coloca +1 s (mapa utc↔gráfico en `chartController`). Sin esto lwc lanzaba "data must be asc ordered".
  - Vigilante también durante el apretón de manos del WS; al volver a la pestaña se reconecta si no hubo mensajes recientes (socket "zombi" de iOS).
  - Huecos > 300 velas → recarga completa; el relleno REST no pisa la vela en vivo si tiene más volumen.
  - WS de binance.com por el puerto 443 (el 9443 suele estar bloqueado).
  - Cambio de tema recolorea también volumen, cruz y línea de precio; protección tras `destroy()`.
  - Cabecera se limpia al cambiar de símbolo; `hourCycle: 'h23'` para evitar "24:05".
  - Las capas (error, esqueleto, botón "Ahora") llevan `z-10` para quedar por encima del canvas.
- 38 tests en verde; probado en navegador: todas las temporalidades conectan "En vivo" sin errores.

### 2026-12-01 (PR2)
- El usuario aprobó empezar la PR2. Rama `feat/pr2-mercados` creada desde `main`.
- Lanzados 2 subagentes de investigación en paralelo (`general-purpose`, sonnet): UX de búsqueda/watchlist/layout/enlaces profundos, y datos de Binance (exchangeInfo, `!miniTicker@arr`, sparklines, pesos, histórico hacia atrás en lwc).
- Informes guardados: `docs/investigacion/ux-mercados.md` y `docs/investigacion/datos-mercados.md`. Clave: `exchangeInfo` completo = 2,6 MB (54 KB gzip); `!miniTicker@arr` trae todo el mercado → usar `<sym>@miniTicker` por favorito; `ticker/24hr?symbols&type=MINI` peso 2 hasta 20 símbolos; límite 6000/min por IP.
- Crítico (`Plan`, opus). Decisiones aplicadas:
  - Histórico hacia atrás con número de generación en el controlador (descartar respuestas de otro símbolo/temporalidad); fin si llegan < 1000 velas; tope 20.000 barras; `prependHistory` remapea todo (cambio de hora).
  - La **ruta (hash) es la única fuente de verdad** de símbolo/temporalidad; `appStore` solo recuerda el último para el arranque. Pestañas móviles sin `pushState` (replace / back). Al elegir en la búsqueda solo `navigate()` (sustituye la entrada de la capa).
  - Catálogo descargado y compactado en un **Web Worker** (parsear 2,6 MB congela el móvil); precarga a los ~5 s.
  - Watchlist: WS con vigilante de 60 s; símbolos ordenados y sin duplicados; tickers solo de símbolos del catálogo; fila "No disponible".
  - Gráfico oculto con `visibility:hidden` + `inert` (no `display:none`, que pierde el zoom) y `setActive(false)` pausa el pintado.
  - Al cambiar de símbolo se vacían las series y se muestra el esqueleto.
  - Favoritos guardados como `BINANCE:BTCUSDT` (versión 2 con migración); máximo 50 con aviso.
  - **Recortado de PR2**: panel derecho de estadísticas (→ PR3), caché de sparklines en localStorage, orden por volumen.
  - Extras baratos: `document.title` con precio, sparkline coloreada con línea de apertura, ↑/↓ en la watchlist de escritorio, mostrar la fuente de datos.
- **Implementado** (rama `feat/pr2-mercados`):
  - `core/search.ts` (ranking con alias de nombres), `core/route.ts` (`#/mercados`, `#/grafico/BINANCE:SYM?tf=`), `app/router.ts` (entrada base, capas en el historial), `core/sparkline.ts`.
  - `data/binance/catalog.ts` + `catalog.worker.ts` (exchangeInfo en Worker, caché 24 h por host), `rest.ts` (`fetchTickers` por lotes de 20 con reintento uno a uno, `fetchMarketVolumes`, `fetchSparkline`), `watchFeed.ts` (`<sym>@miniTicker`, vigilante 60 s), `data/markets.ts` (servicio: catálogo, volúmenes 15 min, sparklines concurrencia 4 / 10 min).
  - `state/watchlistStore.ts` (favoritos `BINANCE:SYM` v2, recientes, orden, deshacer), `state/marketBoard.ts` (precios por símbolo fuera de React).
  - `chartController`: `reset`, `setActive`, histórico hacia atrás (`onNeedOlder`/`prependHistory` con generación). `ChartView` con indicador "Cargando histórico…".
  - UI: `Watchlist`/`WatchRow`/`Sparkline`/`StarButton`, `SearchOverlay` (combobox ARIA), `BottomTabs`, `ui/toast.tsx`, cabecera con par-botón + estrella, `document.title` con precio. Layout: <768 px pestañas; ≥768 px watchlist lateral 280/300 px.
- Probado en navegador (escritorio y móvil 375×812): watchlist en vivo con sparklines, pestañas sin acumular historial, gráfico oculto conserva ancho y zoom, búsqueda ("bitcoin", "eth/btc") con Enter, atrás cierra/vuelve bien, 4 cargas de histórico 1h (1000→4000 velas, cruzando el cambio de hora) sin errores.
- Bugs encontrados y arreglados en la prueba: Enter en la búsqueda reabría la búsqueda (el foco vuelve al botón del par y el `keypress` lo pulsaba → `preventDefault`); "Más negociados" lleno de stablecoins (filtradas); flecha/signo contradictorios en el título; par cortado en la watchlist estrecha (cotización en 2ª línea).
- Nota: tras cambiar de rama el servidor de Vite quedó colgado (404, CSS sin estilos): reiniciarlo.
- 64 tests en verde; build OK (140 KB gzip JS + worker 0,5 KB).
- **Revisión de código** (agente `general-purpose`, opus): 9 hallazgos, todos aplicados:
  - Bucle de peticiones de histórico al fallar la red → backoff 2 s → 30 s en `chartController.olderFailed`.
  - Router: todas las entradas llevan `{cvt:true}` (recargar ya no duplica la base); `goToMarkets()` hace `back()` si el gráfico se abrió desde la lista (`fromMarkets`); `closeOverlay` con bandera `closing` (sin doble retroceso).
  - `parseRoute` con `try/catch` en `decodeURIComponent` (hash mal codificado dejaba la app en blanco).
  - Accesibilidad: estrella de la cabecera tabulable, tecla F en la watchlist, resto de la app `inert` con la búsqueda abierta, Esc en todo el diálogo; índice activo de la búsqueda acotado al cambiar la lista.
  - `setHistory` notifica `onScrolledAway(false)`.
  - La watchlist ya no incluye el símbolo del gráfico (cada cambio de mercado reconectaba su WS).
- 68 tests en verde; build OK; flujo móvil re-probado.

### 2026-12-01 (PR3)
- El usuario aprobó la PR3. Rama `feat/pr3-grafico`.
- Investigación en paralelo (2 × `general-purpose`/sonnet): API de lwc 5.3 (paneles, tipos, indicadores, leyenda) y UX (indicadores, tipo de gráfico, ajustes, paletas daltónicas, panel derecho). Resumen en `docs/investigacion/grafico-ajustes.md`.
- Licencia lwc: el paquete npm no trae NOTICE; el README exige el aviso de atribución + enlace a tradingview.com (el `attributionLogo` cubre el enlace). En "Acerca de": "TradingView Lightweight Charts™ — Copyright 2023 TradingView, Inc." + enlace.
- Hecho: `core/indicators.ts` (+9 tests: SMA, EMA semilla SMA, Bollinger σ poblacional, RSI Wilder, MACD, Heikin-Ashi; recálculo desde índice idéntico al completo), `state/settingsStore.ts` (tema, paleta, tipo de gráfico, indicadores, destellos, panel de estadísticas), `styles/tokens.css` (tema claro forzable con `data-theme`, paletas `data-palette` azul-naranja / turquesa-magenta en oscuro y claro, colores de indicadores Okabe-Ito), `app/theme.ts` (aplica atributos + `theme-color` y emite `cvt:theme` para recolorear el gráfico).
- Crítico `Plan` (opus). Decisiones aplicadas:
  - Cruz y leyenda por **índice lógico** sobre `data` (velas reales): con HA/línea/área la cabecera sigue mostrando OHLC real.
  - `flush` con varias velas (pestaña oculta / relleno): `mergeCandles` da el primer índice cambiado → recálculo y `update()` de cada índice hasta el final en todas las series.
  - Paneles inferiores recreados siempre en orden fijo RSI → MACD (`layoutPanes`), stretch 3:1:1; las guías 30/70 del RSI se recrean con su serie.
  - Cambio de tipo: `removeSeries`+`addSeries` con `setSeriesOrder(0)` (principal debajo de medias/bandas) y rango lógico restaurado.
  - Precisión: superpuestas = la del mercado; RSI 2; MACD `macdPrecision()` (2 si el precio tiene ≤ 2 decimales, si no +2).
  - Sin volumen, margen inferior 0,08 en vez de 0,22. "Cargando histórico…" abajo (no choca con la leyenda).
  - Hojas (tipo, indicadores) y diálogo de Ajustes como capas del historial (atrás cierra), resto `inert`.
  - Script en línea en `index.html` que aplica tema/paleta guardados antes de pintar; `merge` del store valida tipo/paleta/tema.
  - Marca de agua (`createTextWatermark`) "PAR · tf"; cruz `MagnetOHLC` en táctil; paneles no redimensionables en táctil; atajos `I` y `,`.
  - **Recortado a PR4**: panel derecho de estadísticas 24 h.
- Implementado además: `chart/indicatorEngine.ts` (+8 tests: incremental = completo, activar tarde, valuesAt real, `mergeCandles`, `layoutPanes`), `chartController` reescrito (6 tipos, volumen, EMA 20, SMA 50, BB 20/2, RSI 14, MACD 12/26/9), `ChartLegend` (plegable en móvil con ≥3 filas; tocar fila quita el indicador con "Deshacer"), `ui/Sheet.tsx`, `features/chartTools/ChartTools.tsx` (iconos propios), `features/settings/SettingsView.tsx` (tema, paleta con vista previa, destellos, datos, Acerca de con licencias), 3ª pestaña móvil "Ajustes" (`#/ajustes`), engranaje en escritorio, versión 0.3.0 inyectada (`__APP_VERSION__`).
- Probado en navegador: 6 tipos sin mover el encuadre ni errores; 3 paneles con todo activo; tema claro + azul-naranja aplicados a gráfico/lista/cabecera y mantenidos al recargar; móvil con leyenda plegada y pestaña Ajustes; histórico hacia atrás 1000→2000 con 11 series sin errores.
- Bugs de la prueba arreglados: interruptores desbordaban la hoja (faltaba `left-0` del círculo); MACD de BTC con 4 decimales; chips 1D/1S ocultos en móvil sin pista (degradado en el borde).
- 85 tests; build 153 KB gzip JS.
- **Revisión de código** (agente `general-purpose`, opus): 6 hallazgos, todos aplicados:
  - Grave: `removeSeries` en lwc 5.3 borra un panel vacío → al cambiar de tipo con RSI/MACD y sin volumen el precio acababa en el panel del RSI. Arreglo: `panes()[0].setPreserveEmptyPane(true)`.
  - Grave: `localization.priceFormatter` se aplica a TODAS las escalas (ejes RSI/MACD con decimales del precio). Arreglo: quitado; cada serie usa `priceFormat` `custom` con sus decimales (`priceFmt()`).
  - Capa `settings` con ventana estrecha dejaba la app `inert` sin diálogo → el diálogo se pinta siempre que la capa exista.
  - Atajos desactivados con el diálogo de Ajustes (ruta) abierto; `setHistory` limpia la cruz; `fromMarkets` se conserva al pasar por Ajustes (+1 test de router).
  - Pendiente menor: las miniaturas de paleta en Ajustes usan siempre los colores del tema oscuro.
- Comprobado en navegador con PEPE (sin volumen, RSI+MACD, cambio a Línea): precio en el panel 0, ejes RSI "80/45,26" y MACD con sus decimales. 86 tests; build OK.

### 2026-12-01 (PR4)
- PR3 fusionada (squash `6e338e0`). El usuario pidió fusionar tras la revisión y seguir con PR4 sin preguntar.
- Investigación (2 × `general-purpose`/sonnet): `docs/investigacion/pwa.md` y `docs/investigacion/cache-offline.md`.
- Dependencias: `idb` 8 (runtime); dev: `vite-plugin-pwa` 2.0 (peer Vite 8 OK), `workbox-build`/`workbox-window` 7.4.1, `@vite-pwa/assets-generator` 2.0 (usa sharp; funciona en Windows), `fake-indexeddb` 6. `npm audit`: 4 moderadas en glob/minimatch dentro de workbox-build (solo en build, con patrones propios) → aceptado.
- Logo nuevo propio (`public/logo.svg`, también favicon): 3 velas ascendentes turquesa→azul→violeta sobre #0E1116. Iconos generados con `npm run generate-pwa-assets` (`pwa-assets.config.ts`, maskable con padding 0,08).
- `vite.config.ts`: VitePWA (prompt, manifest es, shortcuts Mercados, precache de la carcasa), desactivado en `mode === 'test'`. `index.html`: iconos y meta iOS.
- `src/data/cache/db.ts` (+6 tests con fake-indexeddb): series LRU 40 × 1500 velas, meta, nunca lanza.
- Crítico `Plan` (opus). Decisiones:
  - El arranque sin red fallaba: `resolveBinanceHost` antes de leer nada y `forgetBinanceHost` en cualquier error. Ahora: leer IDB primero; no olvidar el host en errores de red (TypeError / offline); reintento en el feed con backoff 2→30 s e inmediato con `online`.
  - Revalidar = rellenar hacia delante desde la última vela guardada (`catchUp`, páginas con `startTime`, máx. 5; sin solapamiento o más páginas → recarga completa). Se usa también al reanudar (sustituye a la recarga de 1000 que perdía el histórico hacia atrás). El WS se abre tras cerrar el hueco.
  - Registro de caché con `hostId`, `meta` y versión; velas validadas (orden estricto) y siempre en UTC.
  - Escrituras: al recibir histórico/relleno, al cerrar una vela y en `pagehide`/`visibilitychange:hidden` (desde ChartView con `ctrl.snapshot()`; `data/` no importa `chart/`).
  - Lotes de >300 velas en vivo → `setAllData` en vez de miles de `update()`.
  - `liveMarket.dataAt` (hora de los datos mostrados si son guardados) → la píldora muestra "· datos de HH:MM".
  - `persist()` solo en modo standalone. Aviso de actualización como toast persistente. "Instalar app" en Ajustes.
  - **Recortado**: panel de estadísticas y watchlist sin conexión (→ PR4b), migrar catálogo a IDB, screenshots.
- **Pausa pedida por el usuario** (PR4 a medias, commit local en `feat/pr4-pwa`, sin subir ni PR). Hecho y en verde (105 tests, build OK con SW de 22 entradas):
  - `data/binance/catchUp.ts` (+6 tests), `feed.ts` reescrito (caché → red → WS; reintentos; no olvida host sin red) (+6 tests), registro de caché con `hostId`/`meta`/`v`.
  - `chartController`: `snapshot()`, lotes >300 con `setAllData`. `ChartView`: `dataAt`, guardado al estar al día, al cerrar vela, en `pagehide`/oculto y al cambiar de símbolo.
  - `StatusPill` con "· datos de HH:MM" (`formatDataTime`: fecha si no es de hoy, +test).
  - `app/pwa.tsx`: aviso persistente de versión nueva, instalación (`beforeinstallprompt`, guía iOS), `persist()` solo instalada. Ajustes: sección "App" y "Borrar caché local" también vacía IndexedDB.
  - Bug evitado: en `SettingsView` la función local `clearCache` tapaba la importada (recursión) → importada como `clearIndexedDbCache`.
- **Falta para cerrar PR4**: probar en el navegador (dev: arranque con caché, Ajustes › App; `npm run build && npm run preview`: SW, manifest/instalable, modo sin red con recarga, aviso de actualización), revisión de código con agente, PR y fusión.
- El usuario pidió dejar el traspaso reflejado también fuera del chat para seguir desde otro ordenador: creado `docs/TRASPASO.md` (estado, siguientes pasos, método de trabajo, arranque, trampas), enlazado desde `CLAUDE.md` (ahora pide leerlo primero y mantenerlo al pausar); rama `feat/pr4-pwa` subida a GitHub con PR en borrador que resume el estado.

### 2026-12-02 (PR4, otro ordenador)
- Retomado en otro PC (usuario `Angel`, carpeta `C:\Users\Angel\Desktop\candleviewtrade`): clonado, `npm install`, 105 tests y build en verde (Node 26.13).
- **Prueba en dev** (panel de navegador): BTC 1m en vivo; IndexedDB guarda `BINANCE:BTCUSDT:1m`. Sin red simulada en la página (`fetch`/`WebSocket` rotos + evento `offline`) y cambio a ETH guardado → pinta al momento con "Sin conexión · datos de 07:54"; al devolver la red y lanzar `online` vuelve a "En vivo" solo. "Borrar caché local" vacía IndexedDB y las claves de host/catálogo; `cvt:app` (y favoritos) se conservan. Consola: solo el aviso del navegador "Ping received after close" al cerrar un WS al cambiar de par (benigno).
- **El panel de navegador de Claude no admite service workers** ("An unknown error occurred when fetching the script", aunque `/sw.js` responde 200). La PWA real se probó con **Edge sin ventana + puppeteer-core** (instalado en una carpeta temporal, no en el repo) contra `vite preview` :4173:
  - SW `activated`, 14 entradas precargadas, página controlada tras recargar.
  - `Page.getInstallabilityErrors` → ninguno (instalable).
  - **Sin red y recargando**: arranca, pinta las velas guardadas y muestra "Sin conexión · datos de 07:57"; al volver la red pasa a "En vivo" solo. La watchlist sale sin precios (esqueleto) → previsto para PR4b.
  - **Aviso de versión nueva**: con la página abierta y controlada, build distinto (comentario temporal en `index.html`) + `registration.update()` → sale "Hay una versión nueva de la app"; "Actualizar" recarga con el SW nuevo y el aviso desaparece. (Ojo al probarlo: si se cierra el navegador entre medias, el SW en espera se activa solo y no hay aviso.)
- **Revisión de código** (agente `general-purpose`, opus): sin problemas en SW (no cachea la API), orden de velas ni claves de caché. 6 hallazgos, todos aplicados en `feed.ts`/`pwa.tsx`:
  1. (Media) `loadOlder` sin host (sin red / conectando) devolvía `[]` → el gráfico daba el histórico por terminado para siempre. Ahora lanza error → ruta `olderFailed` con backoff (+test).
  2. (Media) Petición REST colgada (wifi sin salida, portal cautivo) dejaba "Conectando…" para siempre. Ahora `withTimeout` (20 s, `setTimeout` propio: `AbortSignal.any` no está en Safari < 17.4) en conectar y en `fillGap`; `TimeoutError` cuenta como error de red (no olvida el host) (+test).
  3. (Baja-media) `catchUpFrom` solo protegía `fresh[0]` frente a la vela en vivo más nueva; ahora busca la vela con el mismo `time` y no hace retroceder `current`.
  4. (Baja) `metaP` sin `.catch` → "Uncaught (in promise)" en cada reintento sin red.
  5. (Baja) El aviso de versión nueva desaparecía si otro toast lo sustituía; ahora reaparece cuando no hay toast.
  6. (Baja) `this.host` se asignaba antes de cargar → posible mezcla de velas de dos hosts. Ahora se asigna solo tras cargar bien; `fullLoad`/`catchUpFrom` reciben `host` y `signal`.
- Añadido `<meta name="mobile-web-app-capable">` (Edge avisaba de que el de Apple está obsoleto).
- 107 tests, build OK, prueba PWA en Edge repetida sin errores de consola (salvo los de red esperados sin conexión).
- PR4 fusionada (squash `5f6679b`) con el visto bueno del usuario (el permiso automático de Claude Code bloqueó el primer `gh pr merge`).

### 2026-12-02 (PR4b)
- El usuario aprobó empezar la PR4b. Rama `feat/pr4b-estadisticas-offline` desde `main`.
- Fallo detectado al leer el código: `markets.setWatched` sale sin reintentar si `host()` falla al arrancar sin red → la watchlist se queda en esqueleto aunque vuelva la red (solo se arregla cambiando los favoritos). Se arregla en esta PR.
- Lanzada la investigación en paralelo (2 × `general-purpose`/sonnet): datos (ticker 24 h FULL vs MINI, `@ticker` vs `@miniTicker`, ventanas 7 d, guardado de la watchlist en IndexedDB) y UX (panel derecho, datos desactualizados en la lista). Resumen en `docs/investigacion/estadisticas-offline.md`.
- Crítico `Plan` (opus). Decisiones:
  - **Watchlist**: `setWatched` solo fija los símbolos; una única `ensureWatchFeed()` con un solo temporizador de reintento (backoff `retryDelay`) y un solo listener `online`.
  - **Caché de la watchlist**: un registro `watch` en el store `meta` (`{ v, hostId, entries: {sym: {ticker, spark, at}} }`, < 50 favoritos = pocos KB). Lo guardado solo se aplica si la fila aún no tiene dato vivo (la lectura de IDB puede llegar tarde). `at` = hora del último tick vivo de ese símbolo (no la del volcado; lo que sigue guardado conserva su `at`). Volcado cada 30 s solo si hubo ticks vivos, y en `visibilitychange:hidden`/`pagehide`. Se muestra hasta 7 días.
  - `savedAt` en `BoardEntry` se pone a null en un único sitio (`applyTicker`). Al llegar el primer vivo se descarta la sparkline guardada si tiene > 2 h (si no, el último punto sustituido por el precio vivo dibujaría un salto falso).
  - Hora relativa: "14:32" (hoy), "ayer 23:58", "28 nov 14:32" (`core/format/date`, con tests).
  - `usePriceFlash(price, { armed })`: sin destello en el salto de guardado a vivo.
  - `change24h()` común para fila, cabecera y panel.
  - **Gráfico**: el feed pasa a `<sym>@ticker` siempre (evento `24hrTicker`, `parseTicker` con test); el ticker REST no pisa uno más reciente del WS (comparar `closeTime`).
  - **Cuenta atrás** con el reloj (siguiente múltiplo del intervalo; 1S alineado al lunes 00:00 UTC), en un componente hoja con `setTimeout` alineado al segundo. Subcomponentes con selectores primitivos (no suscribir el panel entero a `last`).
  - **Panel**: sin grupo "Precio" ni OHLCV bajo la cruz (ya están en la cabecera). Grupos: Rango 24 h · Actividad (vol. base, vol. cotización, operaciones, precio medio ponderado y % frente al actual) · Vela (cuenta atrás + volumen). Sin conexión: atenuado si `status !== 'live'` o `dataAt`, respaldo con el ticker guardado de la watchlist (solo favoritos), si no "—".
  - **Layout**: `useMediaQuery('(min-width:1200px)')`; a ≥1200 px panel de 300 px plegable (`settingsStore.statsPanel`, atajo `S`); por debajo, hoja "Estadísticas" como capa `stats` (se cierra si la ventana pasa de 1200 px). Comprobar que el gráfico no pierde el zoom al cambiar de ancho.
  - **Recortado**: cambio 7 d, tira compacta en móvil, `v` en la watchlist, transición animada al quitar la atenuación.
- **Implementado**:
  - `core/stats.ts` (+5 tests): `change24h`, `rangePosition`, `vwapDiff`, `candleCloseAt` (reloj; 1S al lunes 00:00 UTC), `formatCountdown`. `formatDataTime` con "ayer" (+2 casos, incluido el cambio de año).
  - `mapping.ts`: `parseTicker` (`24hrTicker`) y `parseRestTicker` (FULL/MINI) (+2 tests). `Ticker24h` con `volume`, `vwap`, `count`, `closeTime` opcionales. Feed del gráfico con `@ticker` y `emitTicker` que descarta fotos REST más viejas (+1 test).
  - `data/watchCache.ts` (+2 tests: validación/caducidad 7 d, no rejuvenecer, purga). `markets.ts`: `applyTicker` único, `restoreWatchCache()` (llamada en `main.tsx`), volcado cada 30 s / al ocultar / `pagehide`, `ensureWatchFeed` con reintento único.
  - UI: `WatchRow` guardado (reloj + hora, precio gris, % gris con ▲/▼, sparkline en gris, `aria-label`), `usePriceFlash(price, { armed })`, cabecera con respaldo del ticker guardado (atenuado), `features/stats/StatsPanel.tsx` (Rango 24 h con barra, Actividad, Vela actual con cuenta atrás), botón de estadísticas en la barra del gráfico, atajo `S`, hoja "Estadísticas · últimas 24 h".
- **Probado**:
  - Edge sin ventana (puppeteer-core) contra `vite preview`: panel a 1400 px; hoja a 1000 px (con `S`) y en móvil 375×812 (botón); sin errores de consola.
  - Watchlist sin conexión: tras 33 s con red se guardan los 7 favoritos en IDB; recarga sin red → filas con reloj y "10:05", cabecera con el cambio 24 h guardado atenuado, panel "Sin datos en vivo · datos de 10:05" (volumen base, operaciones y precio medio "—": la watchlist usa miniTicker). Al volver la red, las filas pasan a vivo solas.
  - Plegar/desplegar con `S` (dev): el gráfico pasa de 800 a 1100 px y conserva el rango visible.
  - 118 tests, build OK.
- **Revisión de código** (agente `general-purpose`, opus): sin fallos en el reintento único, la no-pisada del vivo, el no rejuvenecer, `emitTicker`, la cuenta atrás ni los selectores. 6 hallazgos, todos aplicados:
  1. (Alta) Cabecera/panel mezclaban el precio de las velas con la apertura del ticker guardado (de otro momento) → % y posición inventados, y en color/destello sin marca de guardado. Ahora, con el ticker guardado de respaldo, el % y la posición salen solo de él y todo va atenuado y sin destello.
  2. (Media) `applyTicker` borraba una sparkline recién bajada si el ticker vivo llegaba después (y no se volvía a pedir en 10 min). Ahora solo descarta la guardada (`!sparkAt.has`); `restoreWatchCache` no pisa una sparkline nueva.
  3. (Media) "Borrar caché local" dejaba en memoria lo guardado y el siguiente volcado lo reescribía → `resetWatchCache()` antes de vaciar IndexedDB.
  4. (Baja) El `hostId` guardado no se comprobaba → `usableEntries(…, hostId)` descarta lo de otro exchange (`knownBinanceHostId()`; host desconocido = se acepta) (+test).
  5. (Baja) Al plegar el panel con su botón se perdía el foco → pasa al botón de estadísticas de la barra.
  6. (Baja) `S` abría la hoja sobre Mercados/Ajustes en estrecho y alternaba en bucle con la tecla mantenida → ignorado con `e.repeat` y fuera del gráfico.
- Re-probado en Edge (watchlist sin conexión, panel, hojas): sin errores. 118 tests, build OK.
