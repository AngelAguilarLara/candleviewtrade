# Registro de progreso — CandleViewTrade

> Documento vivo para traspasos de sesión. **Para retomar, empieza por [`TRASPASO.md`](TRASPASO.md).** Se actualiza **durante** el trabajo. Lo más reciente arriba en "Estado actual"; el historial abajo en orden cronológico.

## Estado actual

- **Fase**: PR1–PR5 fusionadas en `main` (PR5: acciones de EE. UU. y divisas con Twelve Data). Siguiente: **PR6 "Explicado para todos"** (ayudas y señales técnicas con su porqué) y **PR5b** (precio al segundo con Finnhub).
- **Pendiente del usuario**: crear su cuenta gratuita en Twelve Data y pegar la clave en Ajustes › Bolsa y divisas (o al abrir una acción). La PR5 se probó con respuestas simuladas.
- **Flujo de ramas**: rama `feat/...` por PR → `gh pr create --body-file` (en PowerShell 5.1 `--body` rompe las comillas) → `gh pr merge N --squash --delete-branch` → `git checkout main; git pull`.
- **Plan**: `docs/PLAN.md` (5 PRs). PR1 ✅ · PR2 ✅ Mercados · PR3 Potencia del gráfico · PR4 PWA y resiliencia · PR5 Acciones y forex.
- **Bloqueos**: ninguno. **Pregunta pendiente al usuario**: hosting HTTPS para probar en el móvil fuera de casa (GitHub Pages con repo privado requiere plan de pago; Cloudflare Pages / Vercel requieren cuenta). Mientras, `npm run dev` + IP local del PC desde el móvil en la misma wifi.

## Siguientes pasos

1. ~~Terminar PR4~~ ✅ (2026-12-02).
2. ~~PR4b~~ ✅ (2026-12-02). Lo recortado (cambio 7 d, tira compacta en móvil, volumen base/operaciones sin conexión) se hizo el 2026-12-04 en `feat/mejoras-menores`.
3. ~~PR5~~ ✅ (2026-12-02, solo Twelve Data). Siguientes: PR6 "Explicado para todos" y PR5b (Finnhub). Recortado de PR5: Finnhub, histórico hacia atrás de bolsa, CSP, chips de ETF/índices/materias primas.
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
- PR4b fusionada (squash `bc66959`, PR #5) con el visto bueno del usuario (el permiso automático bloqueó otra vez el primer `gh pr merge`).

### 2026-12-02 (PR5)
- El usuario aprobó empezar la PR5. Rama `feat/pr5-acciones-forex` desde `main`.
- **Decisión del usuario**: usar **ambas** claves gratuitas, Twelve Data (histórico y búsqueda) y Finnhub (precio en vivo). Las cuentas las crea el usuario y **las claves las pega él en Ajustes** (Claude no crea cuentas ni escribe claves reales). Mientras, se prueba con respuestas simuladas.
- Lanzada la investigación en paralelo (2 × `general-purpose`/sonnet): proveedores (planes gratis actuales, créditos, CORS, WS, horario de mercado, seguridad de claves) y UX (alta de la clave, búsqueda multi-activo, estado de mercado y cuota). Resumen de UX en `docs/investigacion/acciones-forex.md`.
- **Nuevo requisito del usuario** (guardado en `CLAUDE.md`): la app la usarán él y sus amigos, sin formación en bolsa. Interfaz y datos lo más familiares posible, todo explicado, y señales de posible compra/venta con el porqué. Plan:
  - En la PR5 ya: textos llanos (alta de la clave, estado del mercado, cuota) y explicaciones de los datos nuevos.
  - **PR6 "Explicado para todos"** (ver abajo).
- Comprobado con `curl` (clave pública `demo` de Twelve Data): CORS `*` en ambos proveedores; errores con código HTTP real; sin cabeceras de créditos; `symbol_search` sin clave; forex sin volumen; **velas 1h/4h de acciones ancladas a las 9:30 NY** (14:30 UTC), la última del día más corta; `/api_usage` existe (uso real). Detalle en `docs/investigacion/acciones-forex.md`.
- Crítico `Plan` (opus). Decisiones:
  - **Ids por mercado, no por proveedor**: `US:AAPL` (acciones/ETF de EE. UU.) y `FX:EUR/USD` (divisas), junto a `BINANCE:…`. El horario sale del prefijo. El mercado viaja de extremo a extremo (ruta, `appStore` v2 con `market` y migración, `ChartView`, `StatsPanel`, `marketBoard`, favoritos). La watchlist de Binance solo vigila los `BINANCE:`.
  - Ruta: `formatRoute` codifica (`EUR%2FUSD`); expresión regular por prefijo (admite `BRK.B`, tickers de 1 letra y `/` en divisas); tests de ida y vuelta.
  - **Velas de bolsa ancladas a la sesión** (9:30 NY + k·intervalo, recortadas al cierre); forex/cripto con `floor`.
  - **Sin "vivo" por `/quote`**: el sondeo pide `/time_series?outputsize=2` del intervalo (1 consulta: trae la vela real y corrige la anterior).
  - **Presupuesto de consultas**: intervalo de sondeo = máx(60 s, tiempo hasta las 00:00 UTC / (consultas que quedan − reserva de 100)); pausa tras 10 min sin interacción ("Pausado para ahorrar consultas · toca para seguir"); cola con prioridad (gráfico > resto) y cancelación de lo obsoleto; 8/min con espera. 429 del minuto → esperar; del día → pausa hasta las 00:00 UTC (en hora local). Contador local "≈ quedan N", sincronizable con `/api_usage`.
  - **Ahorro**: con el mercado cerrado y caché posterior al último cierre, 0 consultas; con caché, pedir desde la última vela.
  - Tipos: `Ticker24h.quoteVolume` opcional; `SymbolMeta` con `hasVolume` y precisión deducida de los decimales; `ConnectionStatus` + `'delayed' | 'closed' | 'paused'` (nunca "En vivo" con datos sondeados). Sin volumen → `volume: 0` y sin serie de volumen.
  - Búsqueda: `AbortController`; sin `Digital Currency` (ya está Binance); cripto al instante y "Acciones y divisas" debajo; lo de otras bolsas en una sola línea ("N resultados de otras bolsas no están en el plan gratuito").
  - Lenguaje llano: "Divisa", "Fondo cotizado (ETF)", "consultas de hoy", "Hoy (desde el cierre de ayer)", "Mercado de divisas cerrado" frente a "Bolsa cerrada"; la tarjeta explica por qué hace falta la cuenta.
  - Festivos solo 2026–2027; fuera de rango, solo L–V (+ test que avisa en oct 2027).
  - **Recortado**: **Finnhub entero → PR5b** (precio al segundo, segunda clave opcional con beneficio claro); `loadOlder` de bolsa; CSP (a su propia PR con prueba de la PWA); chips de ETF/índices/materias primas. Favoritos de bolsa en PR5: último precio conocido, sin vivo.
- **Implementado** (PR5):
  - Puro con tests: `core/market.ts` (tipos de mercado y validación de símbolos), `core/route.ts` (codifica la `/`; +1 test de ida y vuelta con `US:BRK.B`, `US:F`, `FX:EUR/USD`), `core/marketHours.ts` (+6 tests: NY con cambio de hora, festivos y cierres a las 13:00, divisas 24×5, velas de bolsa ancladas a las 9:30, último cierre, recordatorio de festivos en oct 2027), `core/format/date.ts` `formatWhen` ("hoy/mañana/el lun a las 15:30") (+1), `data/stocks/quota.ts` (+4: 8/min, 800/día compartido entre pestañas, 429 de minuto/día, intervalo de sondeo según lo que queda), `data/stocks/twelveData.ts` (+6: interpretación de velas, decimales, sin volumen, errores, búsqueda), `data/stocks/stockFeed.ts` (+6: 0 consultas con mercado cerrado y caché al día, carga + sondeo "retrasado", `start_date` con caché, pausa por inactividad y reanudación al tocar, sin consultas de sobra, límites de minuto/día).
  - Integración: `appStore` v2 (`exchange`, con migración), `keysStore` (`cvt:keys`), `ChartView` elige feed por mercado y sin clave muestra `ConnectKeyCard`; divisas sin serie de volumen; `PriceHeader` ("hoy" en bolsa, estrella con el id correcto); `StatusPill` con "Bolsa cerrada · abre hoy a las 15:30" (corto en móvil), "Actualizado a las 10:36", "En pausa · toca para seguir", "Sin consultas hasta …"; `StatsPanel` "de hoy" para bolsa (cierre anterior, volumen en títulos; cuenta atrás anclada a la sesión; "—" con el mercado cerrado); favoritos `US:`/`FX:` con el último precio consultado (misma caché `watch`) o "Ábrelo para ver el precio"; búsqueda con chips Todo/Cripto/Acciones/Divisas, `symbol_search` sin clave con espera de 300 ms y `AbortController`, sugerencias "Para empezar en bolsa", aviso de otras bolsas en una línea; Ajustes › "Bolsa y divisas" (conectar, clave enmascarada, consultas que quedan, cambiar/borrar con deshacer).
- **Probado** (Edge sin ventana, respuestas de Twelve Data **simuladas** y una clave inventada; la búsqueda real sin clave):
  - "apple" → "AAPL · Acción · NASDAQ" + "29 resultados de otras bolsas…"; abrir AAPL sin clave → tarjeta con los 3 pasos; "Probar y guardar" → `/api_usage`, `/time_series`, `/quote` solo a `api.twelvedata.com` con la clave; "Bolsa cerrada · abre hoy a las 15:30" (miércoles por la mañana en España); panel "Rango de hoy / Cierre anterior / Volumen (títulos)"; estrella en AAPL → fila con su último precio; `FX:EUR%2FUSD` → "Actualizado a las 10:37", sin volumen; cuota contada (6). Móvil 375×812: cabecera y búsqueda con chips. Sin errores de consola.
  - Bugs de la prueba arreglados: marca de agua "AAPL/USD" → "AAPL"; "Volumen (títulos)" en divisas; "1 resultados"; en móvil el nombre del mercado se cortaba ("AA…") por la píldora larga y el texto de SPY pisaba la insignia.
  - **No probado**: con una clave real (la pondrá el usuario) ni con la bolsa abierta de verdad (sondeo real cada ~minuto).
- **Revisión de código** (agente `general-purpose`, opus): sin fallos en el envío de la clave (solo a `api.twelvedata.com`, `no-referrer`, nunca en la ruta ni en errores), `parseRoute`, migraciones, festivos/cambio de hora, orden de velas ni StrictMode. 10 hallazgos, todos aplicados (`StockFeed` reescrito con estados `loaded`/`inFlight`/`halted`):
  1. Huecos silenciosos al volver tras un rato (pestaña oculta, pausas, límites): el sondeo de 2 velas se pegaba a una vela de hace horas → con más de 2 velas sin consultar se carga desde la última (+test).
  2. Si la primera puesta al día chocaba con el límite del minuto, luego solo se sondeaba (hueco y la serie no se guardaba) → se reintenta la **carga** hasta que termina bien (+test).
  3. Precio de cierre equivocado todo el fin de semana (`savedAt` es la hora de guardar, no la del dato) → "al día" exige que la última vela llegue al cierre; y con el mercado abierto se consulta justo después del cierre para traer la vela final (+test).
  4. Un feed parado a mitad del resumen avisaba de "al día" y podía guardar velas en la caché del mercado anterior → comprobación de `stopped` (+test).
  5. Sin red, los reintentos gastaban consultas del contador local → solo cuenta si llega al servidor; reintentos solo con la pestaña visible.
  6. Volver a la pestaña saltaba la pausa por cuota y repetía consultas que fallan (clave mala…) o duplicaba una en curso → `halted` e `inFlight` (+test).
  7. Cambiar la clave en Ajustes reiniciaba el gráfico de cripto → la clave solo es dependencia en bolsa.
  8. Con la caché al día (sábado), "Rango de hoy" en esqueleto para siempre → el resumen del día se guarda con la serie (`CachedSeries.ticker`, opcional) y el esqueleto solo sale mientras se espera.
  9. La fila de un favorito de bolsa parecía "de ahora" → siempre con la hora de la consulta.
  10. Textos: abrir gasta 2 consultas (no 1); tras el límite del día se reanuda sola a las 00:00 UTC; con la bolsa cerrada el cambio dice "última sesión", no "hoy".
- 147 tests, build OK; prueba en Edge repetida sin errores (bolsa y cripto).
- **PR6 "Explicado para todos"**: botón "¿Qué es esto?" en estadísticas e indicadores, y un panel de **señales técnicas** (RSI, medias, MACD, Bollinger, volumen) que dice en llano qué indica cada uno y por qué, como lectura educativa con su fiabilidad limitada y el aviso de que no es asesoramiento financiero; sin "compra ya"/"vende ya".

### 2026-12-02 (PR6 "Explicado para todos", rama `feat/pr6-explicado`)

Pedida por el usuario: la app la usarán él y sus amigos, sin formación en bolsa. Todo explicado, y "si es oportunidad de compra o de venta y por qué".

**Investigación** (2 subagentes sonnet):
- `docs/investigacion/senales-tecnicas.md`: reglas, evidencia y fiabilidad.
- `docs/investigacion/ux-principiantes.md`: toggletips, honestidad y marco MAR/MiFID.

Conclusión: la evidencia es débil (los cruces de MACD en cripto aciertan como el azar). Se presenta como **lectura educativa**, con aviso fijo, y nunca "compra"/"vende".

**Crítico (Plan, opus). Decisiones adoptadas:**
1. Vela cerrada por reloj, con una regla pura (`core/candleClosed.ts`):
   - 1w no se cierra al cerrar la bolsa.
   - La última vela de 1h de bolsa dura 30 min.
2. **Sin lectura mientras se ven datos de la caché** (`dataAt !== null`): la caché guarda la vela en curso a medias y saldría un cierre falso.
3. Recalcular en cada volcado del gráfico, con memo por la última vela cerrada. En bolsa, el sondeo corrige la vela anterior.
4. `ChartController.onClosedBars` en lugar de `snapshot()`, que tiene efectos. No se recalcula al cargar histórico antiguo.
5. Hasta 1000 velas de calentamiento, para que el RSI coincida con la leyenda. Cada lectura dice qué vela leyó.
6. Umbrales de tendencia en unidades de **ATR 14** (nuevo `fillAtr`), no en % fijo.
7. Volumen: solo si `meta.hasVolume !== false` y las 21 velas tienen volumen > 0.
8. Lecturas sin datos suficientes, agrupadas en una sola línea.
9. **Sin pestañas ni botón nuevo**:
   - La lectura es la primera sección del panel/hoja de estadísticas, que pasa a llamarse **"Lectura y datos"**.
   - Atajo S, más L como alias.
10. Explicaciones dentro de paneles como desplegables inline (nunca otra hoja: el router solo tiene una capa).
11. Titulares sin jerga ("El precio lleva tiempo subiendo poco a poco"). El nombre técnico va en gris.
12. Bienvenida inline una vez (`settingsStore.readingIntroSeen`) y aviso fijo al pie.

**Recortado a PR6b:**
- Glosario navegable en Ajustes.
- Popover anclado.
- "?" en la cabecera, la píldora y la hoja de indicadores.
- "Volver a ver la bienvenida".

En esta PR sí entra el "?" desplegable de cada grupo de estadísticas, que sustituye a los `title`, invisibles en táctil.

- `src/core/glossary.ts`: 22 términos en llano (`short` y `long`) y una búsqueda sin tildes.
- Implementado (sin PR todavía):
  - `core/candleClosed.ts`, `fillAtr`, `core/signals.ts` (con tests);
  - `ChartController.onTail`;
  - lectura en `ChartView`, que guarda el resultado en `liveMarket.signals`;
  - `ui/Help.tsx`;
  - `features/reading/MarketReading.tsx`;
  - panel "Lectura y datos" con "?" en grupos y filas;
  - botón con bombilla y atajos S/L.
- Probado en escritorio (1400 px, BTC 1h).
- **Pausa** a petición del usuario para seguir en otro ordenador. Lo que falta está en `TRASPASO.md` › "PR6 a medias".

### 2026-12-02 (noche, otro ordenador: retomando PR6)
- "Haz pull y sigue": `main` traía PR4–PR5. Por error no se revisaron las ramas remotas al empezar y se rehizo en paralelo parte de la PR6 (glosario y ayudas con capa apilable en el historial). Al ir a subirla, el push se rechazó porque `feat/pr6-explicado` ya existía en GitHub (commit del usuario de las 15:25, más avanzado: `core/signals.ts`, panel "Lectura y datos", bienvenida). **Se sigue la rama remota**; lo rehecho quedó guardado en la rama `backup/pr6a-ayudas-capas` (subida) por si se quiere reaprovechar: capa `help` apilable en `router.ts` con tests, `HelpLabel`/`HelpSheet`, "Aprende" en Ajustes, aviso único y ayudas en leyenda/cabecera/píldora/hoja de indicadores (encaja con lo previsto para la PR6b).
- Lección (añadida a TRASPASO › trampas): al retomar, mirar SIEMPRE `git branch -r` y `gh pr list` antes de crear una rama.
- Hecho sobre la rama remota:
  - `whatIs(term)` en `core/glossary.ts` (+2 tests): "¿Qué son las bandas de Bollinger?", "¿Qué son la apertura y el cierre?", "¿Qué es Heikin-Ashi?"… Sustituye a `withArticle`.
  - `HelpButton` recibe `entry` (id del glosario) y formula la pregunta con el término del glosario, no con la etiqueta visible (antes salía "¿Qué es esta lectura?" y, con artículo, "¿Qué es el actividad 24 h?").
  - Mercado sin ninguna vela cerrada (recién listado): explica "Todavía no ha terminado ninguna vela de 1 día: este mercado es muy reciente…" en vez de "Aún no hay datos que leer".
- Probado en el navegador:
  - Móvil 375×812: botón bombilla, hoja "Lectura y datos" con bienvenida, resumen, tarjetas y aviso fijo.
  - Tablet 900 px: diálogo.
  - 1m con aviso de ruido; 1S.
  - Recién listados: ARTYB (7 velas, explica que hacen falta 60) y MON (ninguna cerrada).
  - Sin red (fetch/WS rotos en la página): "Sin datos al día…" y píldora "Sin conexión · datos de 21:10".
  - Bolsa y divisas con Twelve Data **simulado** en la propia página (fetch interceptado y clave inventada, borrada después): AAPL con "Actualizado a las…", "hoy" y última vela cerrada correcta; EUR/USD sin lectura ni fila de volumen.
  - Sin errores de consola.
- 181 tests; build OK. Pendiente: revisión de código, PR y fusión.
- **Revisión de código** (agente `general-purpose`, opus), aplicada:
  - La lectura no se actualizaba si no llegaba otro dato (mercado que cierra, par poco negociado) → temporizador hasta el fin de la vela en curso (`candleEndsAt` + margen).
  - Repintado por datos tardíos/reloj adelantado → la última vela solo cuenta como cerrada tras un margen (3 s cripto, 90 s bolsa/divisas por el sondeo). `closedCandles(..., marginSec)` + test.
  - Resumen con 50–60 velas o con la tendencia en contra sin "ligeramente" → el resumen exige `MIN_BARS.trend` (ahora 61: la histéresis lee la vela anterior) y es "ligeramente" salvo con la tendencia a favor.
  - Series planas (monedas estables, valores suspendidos): restos de coma flotante se leían como "por encima de su media", "mitad alta", "impulso a la baja" → tolerancia relativa al precio (`flatEps`, `sgn`) en tendencia, medias, cruces, MACD, Bollinger y resumen; ATR 0 = "de lado" (no "faltan velas"). Tests con precios fijos de 0,00001234 a 187,33.
  - Motivo real de lo no disponible (`reason: 'bars' | 'novolume'`): "Sin lectura de volumen: en algunas de las últimas velas no hubo actividad".
  - Panel sin lectura según el motivo: datos guardados, consultas en pausa/sin clave, recién listado (`liveMarket.readingTooNew`), error, cargando.
  - Lenguaje: "suele leerse como que el movimiento gana fuerza…"; etiquetas "Lectura al alza / a la baja" en vez de "Hacia la subida/bajada".
  - Esc cierra el "?" desplegado.
  - **No aplicado (menor, apuntado)**: volumen relativo con velas de distinta duración en bolsa (última vela corta de la sesión).
- 191 tests; build OK; re-probado en el navegador (BTC 1m: lectura al cerrar la vela sola, sin errores).

### 2026-12-02 (PR6b "Ayudas por todas partes")
- PR6 fusionada (#7, squash `b0d4c4a`). El usuario aprobó la PR6b. Antes de crear la rama se comprobaron `git branch -r` y `gh pr list` (solo `main` y `backup/pr6a-ayudas-capas`). Rama `feat/pr6b-ayudas`.
- Sin investigación ni crítico nuevos: es la continuación directa de lo ya investigado y criticado en la PR6 (`explicado-ux.md` y `ux-principiantes.md`, y las decisiones del crítico de la PR6: capa `help` apilable, etiqueta entera como botón, test de lenguaje).
- Hecho:
  - `app/router.ts` y su test traídos tal cual del respaldo (capa `help` apilable; `main` no los había tocado).
  - `core/glossary.ts`: nuevas entradas `velas-huecas`, `tipos-grafico`, `estado` y `horario`; `GLOSSARY_SECTIONS` (3 temas, cubren todo el glosario) e `isGlossaryId`. Tests: secciones sin huecos ni repetidos, y control de lenguaje (imperativos y consejos; se permiten negaciones como "no garantiza").
  - `features/help/HelpSheet.tsx`: `HelpLabel` (etiqueta subrayada con ⓘ) y `HelpSheet` (corto + largo; mostrar/quitar el indicador; en la media móvil, EMA 20 y SMA 50). `GLOSSARY_OF_INDICATOR`.
  - **Criterio**: dentro de hojas y paneles, el "?" en línea de la PR6 (`ui/Help.tsx`), que no apila diálogos (hoja de Indicadores por fila; hoja de tipos). Fuera, la etiqueta abre la ayuda apilada (leyenda, chip HA, "24 h/hoy" de la cabecera, píldora: estado / retraso / horario).
  - Leyenda: tocar una fila ya no quita el indicador; abre su ayuda con "Quitar … del gráfico".
  - Ajustes › Aprende (`features/help/Learn.tsx`): glosario por temas con buscador (`searchGlossary`) y "Volver a ver la bienvenida" (también vuelve a mostrar el aviso de las ayudas).
  - Aviso único "Toca cualquier texto subrayado con ⓘ…" (`settingsStore.helpHintSeen`), oculto mientras haya hojas o ayudas abiertas.
  - Volumen relativo por segundo en bolsa (`readSignals(..., { durationOf })`, con `candleEndsAt`): la última vela corta de la sesión ya no sale como "poca actividad". Con test.
- Probado en el navegador: en móvil, el "?" en línea de Indicadores, la leyenda → ayuda RSI con "Quitar", la cabecera → Cambio, la píldora → Estado, y Aprende con búsqueda ("mecha") y ayuda; en escritorio a 1280 px, Ajustes (atajo `,`) con la ayuda apilada encima (Ajustes `inert` debajo) y atrás vuelve. Sin errores.
- Trampa vista: con el panel del navegador oculto (`innerWidth` 0) la app se cree en móvil; tras `resize_window`, consultar después de que React repinte.
- 195 tests; build OK.
- **Revisión de código** (agente `general-purpose`, opus): sin fallos graves. Los 9 hallazgos aplicados:
  - Volumen por duración: solo intradía (en 1D/1S salía en horas de reloj, no de sesión) y duración nominal si sale ≤ 0 (barras fuera de sesión, cierres tempranos); `readVolume` no normaliza si alguna duración no es > 0.
  - Píldora: el anuncio va en una región `role=status` aparte y el botón conserva su texto visible (+ "¿Qué significa?" oculto).
  - `HelpLabel` sin `aria-label`: el texto visible ("24 h") sigue siendo el nombre (control por voz) + pregunta oculta.
  - El aviso único no pisa otro aviso visible.
  - Glosario: `estado` explica también Conectando/Reconectando/En pausa/Sin consultas; `horario` corrige divisas (domingo 23:00 a viernes 23:00, hora española).
  - Esc en el buscador de Aprende borra la búsqueda sin cerrar Ajustes.
  - `openHelp` solo copia la capa de debajo (no `fromMarkets`/`cvtBase`); ayuda con id inexistente (tras actualizar) → se cierra.
- 195 tests; build OK; re-probado en el navegador sin errores.

### 2026-12-02 (PR5b "Precio al segundo con Finnhub")
- PR6b fusionada (#8, squash `43df148`). El usuario aprobó la PR5b. Ramas remotas comprobadas (solo `main` y el respaldo ya aprovechado). Rama `feat/pr5b-finnhub`.
- Investigación (2 × `general-purpose`/sonnet): `docs/investigacion/finnhub.md` (técnico) y `finnhub-ux.md` (segunda clave opcional, frescura, errores en llano, atribución).
  - Verificado: el WS gratis transmite acciones de EE. UU., divisas y cripto; 1 conexión por clave; clave mala → 401 en el handshake; CORS solo con `?token=`; `/quote` gratis; velas por REST premium (el histórico sigue en Twelve Data); términos: uso personal y cada usuario con su clave.
  - **Sin verificar** (hace falta una clave real): 50 símbolos, `OANDA:EUR_USD`, segunda conexión, ETF y pre/post-market, códigos de condición `c`.
- Hecho: `candleStartAt(kind, intervalo, t)` en `core/candleClosed.ts` (+3 tests): vela de bolsa anclada a 9:30 NY y `null` fuera de sesión; diaria 00:00 UTC; semanal desde el lunes.
- Crítico `Plan` (opus). Decisiones:
  - **Recortado: divisas** (`OANDA:` sin verificar) → PR5c. v1 solo acciones de EE. UU.
  - **Dos cursores** en StockFeed: `current` (lo último de Twelve Data: gobierna sondeo, huecos y `load`) y el estado en vivo (solo pintar). Fusión en un módulo puro `data/stocks/liveMerge.ts` (`applyTrade`, `applyTd`) probado con tablas.
  - Twelve Data manda en las velas **cerradas**; en la vela en curso: máx./mín. de ambos y el cierre del WS si hubo operaciones. El WS **no toca el volumen** (evita contarlo dos veces).
  - Filtros de operaciones: fuera de sesión (`marketStatus` abierto en su `t`, también en 1D/1S), `t` > ahora + 5 s, vela anterior a la actual, vela posterior a la del reloj, y precios a > 1 % de la mediana de las 20 últimas aceptadas (las 5 primeras, dentro del rango del día ±2 %). Pendiente: tabla de condiciones `c`.
  - 'live' solo con la primera operación aceptada y mercado abierto; 60 s sin operaciones → 'delayed'. Con 'live', sondeo cada máx.(cuota, 5 min) pidiendo `ceil(intervalo/tf)+2` velas (≤ 30).
  - Conexión: una por pestaña visible con Web Locks `steal` (al ocultarse se cierra y se suelta); sin Web Locks, conectar igual. Vigilante 60 s. Cerrar sin suscripciones (30 s) y fuera de horario. Desuscribir con 2 s de retraso; resuscribir todo en cada apertura.
  - Clave mala/en uso sin código HTTP: 3 cierres seguidos sin abrir → `/quote`: 401/403 = no válida (parar); 200 = en uso en otro sitio (reintentar en 5 min).
  - La clave nunca en errores ni avisos (`redact`); Chrome sí escribe la URL del WS en su consola local (inevitable, documentado).
  - El controlador del gráfico acepta correcciones de velas anteriores (Twelve Data corrige la vela recién cerrada cuando el WS ya abrió otra).
- **Implementado**:
  - `data/stocks/finnhub.ts` (+4 tests): símbolos (`AAPL`; divisas `OANDA:EUR_USD` preparado pero sin usar), lectura de mensajes del WS (descarta datos raros), `redact` (la clave nunca en textos), `testFinnhubKey` con `/quote`.
  - `data/stocks/liveMerge.ts` (+8 tests): `applyTrade` y `applyTd` con todas las reglas del crítico.
  - `data/stocks/finnhubLive.ts` (+8 tests): una conexión por pestaña visible (Web Locks `steal`), suscripciones con contador, baja con 2 s de retraso, cierre a los 30 s sin suscripciones y al ocultarse, diagnóstico de clave mala o en uso en otro sitio, `useFinnhubStatus`.
  - `ReconnectingSocket.send()` (sin cambiar lo de Binance).
  - `StockFeed`: dependencia `live`. Con la bolsa abierta se suscribe; cada operación aceptada pinta la vela en curso; "En vivo" y fuente "Twelve Data · Finnhub" mientras llegan; 60 s de silencio → "Actualizado a las…"; sondeo de Twelve Data cada máx.(cuota, 5 min) pidiendo varias velas; ticker como mucho 1/s; baja al salir. +3 tests.
  - `mergeCandles`/controlador: corrigen una vela anterior existente (repintado con `setAllData`). +1 test.
  - `keysStore` v2 (`finnhub`, con migración). `FinnhubKeyCard` en Ajustes › Bolsa y divisas: 4 pasos, probar y guardar, clave enmascarada, estado en llano (funcionando, en otra pestaña, en otro dispositivo, rechazada) y quitar con "Deshacer". Glosario `estado` y `retraso` mencionan la clave opcional.
- Probado en el navegador con Twelve Data y Finnhub **simulados** en la propia página (fetch y WebSocket interceptados, claves inventadas que se borran después): AAPL pasa a "En vivo" con "Twelve Data · Finnhub", se suscribe una vez (clave solo en la URL del WS), el precio se mueve, Twelve Data no se consulta en 8 s, Ajustes dice "Funcionando en esta pestaña", y al quitar la clave vuelve a Twelve Data sin reconectar. Sin errores.
- Trampa vista: con el panel del navegador oculto, `requestAnimationFrame` no se dispara (aunque `document.visibilityState` diga "visible") → la app no pinta los cambios en vivo; las capturas sí fuerzan el pintado. Comprobar con `__cvt.push` espiado o con capturas.
- **Pendiente (necesita una clave real del usuario)**: probar 10 min con la bolsa abierta. Sin verificar: límite de 50 símbolos, segunda conexión con la misma clave, ETF y pre/post-market, códigos `c`.
- 222 tests; build OK.
- **Revisión de código** (agente `general-purpose`, opus): 11 hallazgos (+3 menores), todos aplicados:
  - Grave: huecos de velas → una operación solo puede abrir la vela INMEDIATAMENTE siguiente (las que faltan las trae Twelve Data).
  - Grave: socket "zombi" tras el diagnóstico → `ReconnectingSocket` no reconecta si se cerró a propósito (también desde un aviso de `onState`), y el diagnóstico se lanza fuera del aviso.
  - Candado: generación por petición (cambiar la clave ya no se roba el candado a sí misma); otro error del candado → conectar sin él; quien perdió el candado estando visible no lo vuelve a robar en cada suscripción (solo al ponerse a la vista).
  - Diagnóstico no reentrante (`diagnosing`) y desconexión al terminar; `retryTimer` limpio en `setKey`/`dispose`.
  - StockFeed: sin cuota y con precio al segundo, comprobación al cierre; al callarse con la bolsa cerrada → `enterIdleState` (cerrado, vela final, fuera el WS); al callarse con la bolsa abierta → vuelve YA al ritmo normal; con 'live' el umbral de hueco sigue el ritmo de 5 min (en 1m ya no recarga entera cada sondeo); `/quote` no pisa el último precio en vivo; la cabecera no retrocede a una vela corregida; la vela en vivo anterior conserva sus operaciones si Twelve Data la corrige dentro del margen; pausa por inactividad → fuera el precio al segundo; error de red de Twelve Data con precio al segundo funcionando → no dice "sin conexión"; `stop()` sin avisos tardíos.
  - +4 tests (226).
- Re-probado al día siguiente (3 dic, 18:13 UTC, bolsa abierta) con Finnhub y Twelve Data simulados: "En vivo", una suscripción, 2 consultas a Twelve Data, la vela se mueve, sin errores.
- Bug encontrado en la prueba: el título de la pestaña no se actualizaba con precios que cambian más de una vez por segundo (la espera se reiniciaba con cada cambio). Ahora se actualiza como mucho cada segundo sin atascarse.
- 226 tests; build OK.

### 2026-12-03 (prueba con las claves reales del usuario)
- PR5b fusionada (#9, squash `041b428`). El usuario creó y pegó él mismo sus claves de Finnhub y de Twelve Data (en el panel del navegador; Claude solo abrió Ajustes y dejó el cursor en el campo).
- **Verificado con claves reales** (3 dic, ~19:45 en España, bolsa abierta): AAPL con Twelve Data · Finnhub, "En vivo", el precio se mueve al segundo. La conexión única por clave funciona.
- **Problema causado por las pruebas de Claude**: la caché local (IndexedDB) del panel del navegador guardaba velas SIMULADAS de AAPL (~190) de las pruebas del día anterior; la app pegó el precio real (~345) a ese histórico → escala de 140 a 360 ("no hay término medio de zoom"). Se borró la base `cvt-cache` del panel (claves y favoritos intactos). Lección (añadida a TRASPASO › trampas): tras simular datos en el navegador, borrar también la caché IndexedDB, no solo localStorage.
- **Bug real encontrado con datos reales** (rama `fix/decimales-bolsa`): el precio salía como "345,31000000" porque los decimales se deducían del texto de Twelve Data, que trae restos de coma flotante ("256.089996"). Ahora `tdPrecision`: acciones 2 decimales (4 por debajo de 1 $), divisas entre 2 y 5 (3 con precio alto). Las cachés guardadas con 8 decimales se corrigen al leerlas. El test de antes daba por bueno el fallo (esperaba 6 decimales) y se ha corregido. +1 test.
- Lista de favoritos en la columna lateral (280 px): los nombres salían cortados ("B…", "D…") → huecos y columna de precio más estrechos en escritorio; ahora caben enteros.
- 227 tests; build OK.
- Fusionado como PR #10 (`0e840a3`).

### 2026-12-04 (mejoras menores, rama `feat/mejoras-menores`)
- El usuario eligió "Mejoras menores" de la lista pendiente.
- `formatVolume`: los miles de millones salen como "1,2 mil M" (Intl en es-ES daba "1218,7 M"). Los umbrales se aplican tras redondear: 999,96 M → "1 mil M". Los billones españoles siguen como "B", igual que Intl. +1 test con 5 casos.
- Las claves de Twelve Data y Finnhub usan `useId`: antes el id del campo `td-key` se duplicaba con la tarjeta a la vez en el gráfico y en Ajustes.
- Las muestras de paleta en Ajustes siguen el tema visible con `useIsLightTheme()` en `app/theme.ts` (escucha `THEME_EVENT`). En claro usan los tonos claros de `tokens.css`.
- Favoritos sin conexión: el ticker completo del gráfico abierto (cripto: volumen base, operaciones y precio medio) se apunta con `noteFullTicker`. `withExtras` lo añade a la fila durante 15 min como máximo, así se guarda en IndexedDB y el panel sin red ya no muestra "—" en el par que se miró. +4 tests.
- **Cambio en 7 días** (solo cripto): `fetchOpen7d` llama a `GET /api/v3/ticker?symbol=&windowSize=7d&type=MINI` (peso 4). `data/binance/weekChange.ts` (`useOpen7d`) lo pide al abrir el panel, lo recuerda 5 min y lo refresca cada 5 min mientras el panel está abierto. Es una fila "Cambio en 7 días" en el grupo de rango y usa el precio en vivo. El glosario "cambio" lo menciona. Bolsa y divisas no lo tienen: costaría consultas de Twelve Data.
- **Franja compacta** (`StatsStrip`, por debajo de 1200 px, donde no hay panel fijo): una línea bajo las temporalidades con máx./mín. de 24 h (o de hoy) y volumen. Cripto muestra el volumen en la moneda de cotización; acciones, en títulos; divisas no tienen volumen. Al tocarla abre "Lectura y datos".
- Probado en el navegador (375×812): la franja muestra "Máx 24 h 54.574,01 · Mín 24 h 48.900,00 · Vol 5 mil M USDT", el panel muestra "Cambio en 7 días ▼ -17,61 %", las paletas usan tonos claros con tema claro (y con Sistema en claro), no hay ids duplicados y la consola está sin errores. El tema del panel del navegador se dejó en "Sistema".
- 232 tests; build OK.
- **Revisión de código** (agente `general-purpose`, opus). Aplicados los 4 hallazgos "antes de fusionar" y varios opcionales:
  - El 7 d ya no mezcla un precio guardado con la apertura de ahora: solo se muestra con datos en vivo. Además, sin red, una apertura recordada vale 30 min como máximo.
  - La franja se lee con lector de pantalla (texto sr-only "Abrir lectura y datos:" en vez de un `aria-label` que tapaba el contenido).
  - Con datos guardados, la franja dice "De HH:MM" con un punto gris.
  - En bolsa el volumen dice "acciones".
  - `parseMiniTicker` lee ya el volumen base `v`, así que los extras solo aportan las operaciones y el precio medio.
  - Los extras y la caché del 7 d van por host (binance.com y binance.us son mercados distintos).
  - El intervalo del 7 d es el TTL + 5 s; si no, no se renovaba hasta pasados ~10 min.
  - El 7 d tiene su propio grupo "Más plazo", con la ayuda "cambio".
  - La franja mide 40 px de alto y el volumen se recorta antes que la flecha.
  - +1 test (233).
- Nota: no hay configuración de Prettier en el repo; no pasarlo, porque reformatea archivos enteros con su estilo por defecto.
- Fusionado como PR #11 (squash `57e3cfb`).

### 2026-12-04 (PR5c "Divisas al segundo", rama `feat/pr5c-divisas-al-segundo`)
- El navegador del panel había perdido su almacenamiento: no estaban las claves y los favoritos habían vuelto a los de serie. El usuario volvió a pegar sus claves de Finnhub y Twelve Data.
- **Comprobado con la clave real** (vie 4-dic, ~19:40 UTC): el WS gratuito de Finnhub da `OANDA:EUR_USD`, `USD_JPY`, `GBP_USD` y `XAU_USD`.
  - Unos 18–57 precios cada 20 s, con `v = 0`, sin códigos `c` y un retraso de unos 0,6 s.
  - Los precios llevan medio pip (EUR_USD con 6 decimales).
  - Twelve Data (`/price`) 1,08285 y OANDA 1,08286: coinciden, no hay saltos.
- **Crítica** (`Plan`, opus), aplicada:
  - Un salto real de más del 1 % bloqueaba el precio para siempre. Ahora 5 rechazos parecidos (±0,2 %) durante 3 s o más se aceptan como nuevo nivel; un cierre de Twelve Data lejos de la mediana la reinicia; y la mediana se vacía al recargar.
  - Domingo en 1D y 1S: los precios del domingo UTC se ignoran en divisas diarias y semanales. En la semanal irían a la vela de la semana pasada, y la vela de domingo no existe en Twelve Data.
  - Silencio de 120 s en divisas antes de volver a "Actualizado". Antes era de 60 s, y los pares con poco movimiento parpadeaban y gastaban consultas.
  - La fuente aparece como "Twelve Data · Finnhub (OANDA)". La tarjeta y el glosario explican en llano que en divisas no hay una bolsa central.
- Cambios: `liveMerge` con `kind` (`LiveKind`); StockFeed sin `kind !== 'us'`, con `liveOpenAt`; ChartView pasa `live` en fx; textos.
- **Fallo real encontrado al probar**, que también afectaba a las acciones desde la PR5b:
  - Tras recargar salía "No se pudieron cargar los datos".
  - Causa: la caché guardaba como última una vela abierta por el precio al segundo que Twelve Data aún no tenía. Al pedir con `start_date` = esa vela, Twelve Data responde con un error 400 "No data is available on the specified dates" en vez de una lista vacía.
  - Arreglo: se pide desde 5 velas antes (`RELOAD_OVERLAP`), y `isNoDataError` trata ese error como "no hay nada nuevo" cuando se pidió con fecha de inicio.
- Probado en el navegador con las claves reales: EUR/USD 1m "En vivo" con "Twelve Data · Finnhub (OANDA)", 9 actualizaciones de vela en 20 s y recarga sin error. AAPL sigue "En vivo".
- 245 tests (+8); build OK.
- Queda: a las 21–22 h UTC (cambio de día de OANDA) puede haber silencios. Al cerrar cada vela, Twelve Data la sustituye entera, así que una mecha que solo vio OANDA puede desaparecer. Es aceptable y está documentado. Los festivos (25-dic, 1-ene) siguen dando el mercado de divisas por abierto, como antes.
- **Revisión de código** (`general-purpose`, opus), aplicada:
  - El escape de saltos no funcionaba con mucho volumen (5 rechazos llegan en menos de 3 s). Ahora hay racha con `rejectedSince` y un hueco de más de 60 s entre rechazos empieza otra.
  - Al recargar, si Twelve Data aún no tenía la vela abierta en vivo, `current` retrocedía y el precio al segundo no arrancaba. Ahora la vela en vivo guardada es la base (`liveSt.candle`) y `current` es la última de Twelve Data.
  - No se manda meta con los decimales de una serie vacía.
- **Fallo encontrado probando tras la revisión**: en 1m, Twelve Data va unos 2 min por detrás. La regla "solo la vela inmediatamente siguiente" rechazaba todos los precios al segundo tras recargar o sondear, y "En vivo" no volvía. Afectaba también a las acciones de la PR5b.
  - Arreglo: `gapStarts` rellena hasta 5 velas que faltan, solo intradía, sin cruzar cierres y con todas las velas intermedias abiertas. Son velas provisionales planas al cierre anterior, con volumen 0. StockFeed emite `[...filled, emit]` y Twelve Data las sustituye en el siguiente sondeo.
- **Segunda revisión** (opus) del relleno:
  - Las provisionales guardadas en caché no se corregían al recargar, porque las filtraba `>= from`. Ahora se emiten todas las velas de Twelve Data (corrigen las existentes) y la vela en vivo guardada se conserva como base.
  - `prev` vale null cuando hay relleno.
  - Pendiente opcional: la lectura de indicadores cuenta las velas provisionales como cerradas durante unos minutos (sesgo pequeño y temporal).
- Probado otra vez en el navegador: EUR/USD 1m pasa a "En vivo" nada más recargar y las velas anteriores tienen sus valores reales.
- 251 tests; build OK.
- Fusionada como PR #12 (squash `c238146`).

### 2026-12-04 (Noticias v1, rama `feat/noticias`)
- El usuario pidió noticias en español que puedan influir en los precios. Investigación y crítica en `docs/investigacion/noticias.md`. El usuario dio el visto bueno ("Sí, constrúyela") a la versión sin cuentas nuevas.
- Fuentes descartadas al probar desde el navegador: Google News RSS, GDELT (un 429 sin cabeceras CORS) y el calendario de faireconomy. Todas fallan por CORS, así que necesitan un proxy (ver la decisión de Cloudflare).
- **Hecho**:
  - `src/data/news/parse.ts`:
    - Lee el RSS de Cinco Días y El País Economía (`feeds.elpais.com`, con CORS) mediante `DOMParser` y `textContent`, nunca como HTML.
    - Solo admite enlaces `https` de `elpais.com`.
    - Filtra por la sección del enlace: economía, compañías, mercados, cripto, fondos e inversión. Quedan fuera opinión, "extras" patrocinados, smartlife y ciencia.
    - Deduplica por enlace o por título normalizado.
  - `src/data/news/relevance.ts`:
    - Diccionario estricto: unas 18 acciones, 6 criptos y "Habla de criptomonedas" para el resto, y divisas solo con el nombre en singular y los bancos centrales.
    - Compara palabras enteras, para no tomar "etherna" por ether ni "yendo" por yen.
    - "Meta" solo cuenta con contexto (facebook, zuckerberg…).
  - `src/data/news/newsFeed.ts`:
    - Caché por fuente: memoria, luego red (y se guarda en IndexedDB `news:<clave>`), luego la copia guardada si falla la red.
    - TTL de 10 min y espera máxima de 6 s.
    - Hook `useNews`, que renueva mientras la pestaña está a la vista.
    - Finnhub `/company-news` de los últimos 7 días, con `?token=`.
  - `src/features/news/NewsSection.tsx`:
    - Sección "Noticias" al final de "Lectura y datos", plegada al empezar, con una línea de resumen y su ayuda "¿Qué son las noticias?".
    - Al desplegarla: el aviso ("puede influir o no… no es una recomendación"), los titulares que mencionan el mercado (p. ej. "Menciona Apple") y "Economía hoy" (5, y "Ver más titulares" hasta 15).
    - En acciones de EE. UU. con clave de Finnhub, un bloque aparte "Sobre AAPL (en inglés, Finnhub)" que solo se pide al abrirlo.
    - Sin colores de sube/baja, sin "última hora", sin traducción y sin marcas en el gráfico (aplazadas).
  - "Borrar caché local" también vacía las noticias en memoria.
- **Probado en el navegador**:
  - BTC: "2 titulares hablan de este mercado", "Menciona el bitcoin", y "Economía hoy" ya solo con noticias económicas.
  - AAPL: "Menciona Apple" y el bloque en inglés carga titulares de Finnhub.
- 268 tests (+17); build OK.
- **Revisión de código** (`general-purpose`, opus). No encontró XSS ni fuga de la clave. Se aplicó:
  - Una respuesta 200 que no es un RSS (página de acceso de una wifi o error del CDN) ya no pisa la copia buena con una lista vacía: `parseRss` y `parseFinnhubNews` lanzan un error.
  - Si falla la red con una copia caducada en memoria, se muestra como guardada y no como al día.
  - Tras un fallo no se reintenta antes de 1 min.
  - Las copias guardadas de más de 2 días no se enseñan.
  - "Borrar caché" durante una descarga: con un contador de generación, lo que llega después ya no se guarda.
  - `useNews` usa el `load` más reciente, por si cambia la clave de Finnhub.
  - `validStored` rehace el `id` y limita los dominios.
  - El aviso dice "No se han podido actualizar · titulares guardados: …" en vez de "Sin conexión… a las ayer".
  - En una cripto sin diccionario propio, el resumen dice "hablan de criptomonedas".
  - Si todos los titulares están arriba, no sale "No hay titulares recientes".
  - Accesibilidad: el esqueleto de carga lleva `role="status"`, el bloque en inglés lleva `aria-controls`, y se quitó el `role="status"` del aviso.
- Las menciones también usan las etiquetas que pone el medio. Por eso un titular sobre el bitcoin etiquetado "Apple" sale en "Menciona Apple". Es intencionado.
- 273 tests; build OK.
- Fusionada como PR #13 (squash `d327e8b`).

### 2026-12-04 (investigación de mejoras de noticias)
- El usuario preguntó qué faltaba y cómo mejorar las noticias, y pidió dejarlo todo preparado para seguir desde otro ordenador.
- **Investigación**: tres agentes `general-purpose`/sonnet en paralelo (fuentes, técnica y UX), más una crítica `Plan`/opus que comprobó los feeds en directo. Resultado y plan en `docs/investigacion/noticias-mejoras.md`.
- **Decisiones del crítico**:
  - Quitar El País Economía: repite 33 de sus 41 titulares y trae noticias de 10 días.
  - Añadir mercados-financieros de Cinco Días.
  - No inflar el diccionario sin fixtures reales.
  - Los chips de glosario, solo con frases inequívocas.
  - "Próximos eventos" en una PR aparte y sin test que caduque.
  - La traducción queda aplazada: solo hay Translator API en Chrome de escritorio.
  - Las marcas en el gráfico se aplazan, quizá para siempre, por el riesgo de falsa causalidad.
- **Orden**: Noticias 2a (fuentes y arreglos) → 2b (relevancia) → 2c (chips de glosario) → Próximos eventos (Fed y BCE, con las fechas verificadas otra vez). Sigue en pie la pregunta de la cuenta de Cloudflare.
- No se ha escrito código; solo documentación.

### 2026-12-06 (Noticias 2a: fuentes y arreglos, rama `feat/noticias-2a`)
- Contexto: el usuario pidió hacer `git pull` y seguir. La PR6 que estaba en pausa en este ordenador ya se había fusionado en el otro (#7 y #8), así que se siguió con la siguiente tarea del traspaso, Noticias 2a. El plan ya estaba investigado y criticado (`investigacion/noticias-mejoras.md`).
- **Fuentes**:
  - Fuera El País Economía.
  - Dentro el feed de mercados-financieros de Cinco Días: 28 titulares, CORS `*`, comprobado el 6-dic.
  - Textos actualizados: el pie dice "Cinco Días (portada y mercados)" y la ficha `noticias` del glosario también.
- **Antigüedad**: solo se enseñan titulares de las últimas 72 h (`MAX_AGE_MS`). Si no queda ninguno: "No hay titulares de los últimos 3 días".
- **Etiquetas**: hasta 25 (`MAX_TAGS`), también al leer la copia guardada. Las crónicas de bolsa reales traen más de 12.
- **Reintentos**: una fuente sin copia que falla ya no se reintenta en cada montaje. Se guarda en un mapa `failures` durante 1 min y se limpia con "Borrar caché".
- **Primera carga**: también con la pestaña oculta. Las siguientes, solo a la vista.
- **Estados** (`NewsResult.reason` y `partial`):
  - sin conexión: "Sin conexión: los titulares aparecerán cuando vuelva la red";
  - el medio no responde: "…Se vuelve a probar en unos minutos";
  - un medio falló: "Uno de los medios no ha respondido: faltan algunos titulares".
- **"hace X min"**: se renueva cada minuto, solo con la sección abierta (`useMinuteClock`).
- **Accesibilidad**:
  - "Ver más" de 44 px y pie de 12 px.
  - `motion-reduce:transition-none` en las dos flechas.
  - El contraste de `text-muted` ya cumple AA: 5,1–6,3:1 en oscuro y 5,2–5,4:1 en claro. Sin cambios.
- **Rendimiento medido** (no se recorta el XML):
  - `DOMParser` con la portada de 291 KB tarda 11–18 ms en escritorio, del orden de 50–100 ms en un móvil lento, cada 10 min.
  - No compensa una regex frágil para quitar `content:encoded`.
- **Fixtures reales** en `src/data/news/fixtures/` (6-dic, recortadas: titular, enlace, fecha y etiquetas; 52 KB y 19 KB), más `newsFixtures.test.ts`.
- **Probado en el navegador** (1400 px y 375 px) con los feeds reales: titulares de bitcoin arriba, "Economía hoy" y "Ver más".
- `.gitignore`: `*.tsbuildinfo` (lo genera `tsc -b`).
- **Revisión de código** (`general-purpose`, opus). Sin fallos graves. Se aplicó:
  - "Sin conexión" ya no se queda puesto con la red de vuelta: `useNews` escucha `online` y `clearNewsFailures()` reintenta al momento.
  - Noticias de Finnhub: con la clave mal o sin cupo, el mensaje remite a revisar la clave, no a "los medios no responden".
  - `useMinuteClock`: al abrir tras un rato, el primer pintado usa la hora actual.
  - Test nuevo: un medio que falla pero tiene copia guardada queda como guardado, no como incompleto.
  - La copia vieja `news:rss:elpais-economia` de IndexedDB queda huérfana, son pocos KB, hasta "Borrar caché local". No hace falta migrar.
- 282 tests (+9); build OK.

### 2026-12-06 (Próximos anuncios de la Fed y del BCE, rama `feat/proximos-eventos`)
- Pedida por el usuario tras la Noticias 2a. La Fed decide el 9-dic.
- **Fechas comprobadas hoy en las webs oficiales** (navegador de Claude):
  - **Fed** (`federalreserve.gov/monetarypolicy/fomccalendars.htm`): 8–9 dic 2026. En 2027: 26–27 ene, 16–17 mar, 27–28 abr, 8–9 jun, 27–28 jul, 14–15 sep, 26–27 oct y 16–17 nov. La página avisa de que cada fecha es provisional hasta la reunión anterior.
  - **BCE** (`ecb.europa.eu/press/calendars/mgcgc`): 17 dic 2026, el calendario completo de 2027 (4 feb … 16 dic) y el de 2028 (3 feb … 7 dic).
  - Las horas no salen en los calendarios. Se usan las habituales (Fed 14:00 en Nueva York, BCE 14:15 en Fráncfort) y se muestran como "hacia las…" en la hora del usuario.
- `src/core/centralBanks.ts` (puro, con 8 tests):
  - datos estáticos con fuente y `VERIFIED_AT`;
  - `zonedTime` convierte de zona horaria a UTC con el cambio de hora, usando `Intl`;
  - `upcomingEvents` da el próximo anuncio de cada banco y sigue mostrándolo 3 h después;
  - `banksRunningOut` avisa con 60 días de margen;
  - `formatEventWhen` da textos como "el mié hacia las 20:00" o "jue 17 dic, hacia las 14:15".
  - **Ningún test caduca**: todos usan fechas fijas. Además, uno comprueba que cada fecha cae en el día de anuncio de su banco (Fed en miércoles, BCE en jueves).
- `src/features/events/EventsSection.tsx`, sección "Próximos anuncios" en "Lectura y datos", justo encima de Noticias:
  - una tarjeta por banco con "Decide los tipos de interés del dólar/euro" y la hora;
  - un texto descriptivo: "el precio suele moverse más de lo normal, y nadie sabe hacia dónde";
  - las fuentes enlazadas y la fecha en que se comprobaron.
  - Sin cuenta atrás ni previsiones.
  - Se oculta sola cuando no quedan fechas. En desarrollo avisa por consola si a algún banco le quedan menos de 60 días.
- **Glosario**: fichas `banco-central` y `tipos-interes`, y una sección nueva, "Economía", en Aprende.
- Probado en el navegador a 1400 px y a 375 px.
- **Revisión de código** (`general-purpose`, opus). Se aplicó:
  - Pasada la medianoche del usuario, un anuncio de la víspera decía "hoy, anunciado". Ahora dice "ayer" (pasa a partir de UTC+3; en España y América no ocurre).
  - Un test dependía de la zona horaria del equipo. Ahora usa el mediodía UTC.
  - Los enlaces a las fuentes llevan `aria-label` ("Calendario oficial… (se abre en otra pestaña)").
- 291 tests (+9); build OK.

### 2026-12-06 (Revisión general, bloque A: fallos de datos y fechas, rama `fix/robustez-datos`)
- **Revisión general** pedida por el usuario. Hallazgos y plan en 5 bloques (A–E) en `docs/investigacion/revision-general.md`.
  - Los agentes crítico y del bloque D se colgaron (vigilante de 600 s).
  - El bloque D dejó trabajo a medias en `.claude/worktrees/agent-a166585060bf2e7ba` (rama `perf/carga-y-seguridad`, sin commit).
- **Binance** (`rest.ts`, `feed.ts`):
  - Error con tipo `BinanceHttpError`.
  - Mercado retirado (-1121): estado nuevo `unavailable` ("No disponible"), texto llano y botón "Buscar otro mercado", sin reintentos.
  - 429/418: espera `Retry-After` sin olvidar el host.
  - 3 "errores de red" seguidos con conexión (bloqueo 451 tras viajar o con VPN): se vuelve a elegir host.
  - Nunca se enseña la URL.
- **Hosts** (`hosts.ts`):
  - Principal y espejo se sondean a la vez; Binance.US solo si fallan los dos, y se recuerda 1 h (antes 24 h).
  - Aviso `onBinanceHostChange`: la watchlist (`markets.ts`) recrea su WS con el host nuevo, y las sparklines leen el host en cada vuelta.
- **Caché**: un fallo al abrir IndexedDB se reintenta a los 30 s (antes, apagada toda la sesión).
- **Twelve Data**: la consulta se reserva antes del fetch (`spend()` devuelve su marca) y `refund()` la devuelve si no hubo red. Dos peticiones a la vez ya no pasan el límite de 8/min.
- **Horarios** (`marketHours.ts`):
  - Festivos y cierres a las 13:00 de NYSE **calculados por regla** (Pascua con el algoritmo anónimo; reglas de sábado y domingo; Año Nuevo en sábado no cierra el 31-dic). Coinciden exactamente con el calendario oficial 2026–2027.
  - Desaparecen la lista que caducaba y el test-recordatorio que iba a fallar en oct-2027.
  - Cierres extraordinarios: `US_EXTRA_CLOSED`.
  - Divisas: el día de mercado empieza a las 17:00 NY; cerrado el 25-dic y el 1-ene (regla, sin lista). `lastClose` reescrito.
- Glosario "Estado de los datos": explica "No disponible".
- Tests:
  - 305 (+14): errores de `rest.ts` (nuevo), feed (-1121, 429, bloqueo), hosts (paralelo, 1 h, aviso), cuota (reserva y devolución);
  - festivos oficiales, Pascua, Navidad y Año Nuevo en divisas.
- Navegador: `#/grafico/BINANCE:NOPEXYZUSDT` muestra "No disponible" y "Buscar otro mercado", sin reintentar.
- **Revisión de código** (opus). Se aplicó:
  - `Retry-After` casi nunca es legible por CORS: con 429 se espera al menos 1 min, y con 418, 2 min.
  - El sondeo espera primero al principal (con el espejo ya lanzado), así no frena el arranque.
  - Carrera en la watchlist: tras esperar el host, se relee por si llegó un cambio.
  - "No existe" en Binance.US: se vuelve a elegir host una vez antes de darlo por retirado.
  - El test del aviso de host ya no depende del test anterior.
- 306 tests; build OK.

### 2026-12-06 (Revisión general, bloque D: rendimiento y seguridad, rama `perf/carga-y-seguridad`)
- El agente que lo empezó se colgó. Se retomó su trabajo a medias, se rebasó sobre el bloque A y se terminó.
- **Carga por partes**:
  - React y lightweight-charts van en archivos propios (`codeSplitting` de rolldown en `vite.config.ts`).
  - Se cargan con `React.lazy`:
    - Ajustes, búsqueda y hoja de ayuda: `src/app/lazyViews.ts`, que además las precarga en segundo plano 3 s después de cargar;
    - noticias y próximos anuncios;
    - tarjeta de la clave;
    - feeds de bolsa y Finnhub (`src/data/stocks/load.ts`; solo se descargan con un mercado no cripto o con clave de Finnhub).
  - `LazyLayer` devuelve el foco al cerrar una capa que llegó tarde.
  - `HelpLabel` y `Switch` pasan a módulos propios para no arrastrar Ajustes ni la hoja de ayuda al arranque.
- **Tamaños (gzip)**:
  - Antes: un único JS de 199,8 kB.
  - Ahora: app 50,9 + charts 56,9 + react 68,1, unos 178 kB al arrancar.
  - React y charts (125 kB) no se pueden recortar, así que el objetivo de 150 kB de `PLAN.md` no es alcanzable sin cambiar de librería.
  - A cambio, una versión nueva de la app solo descarga el código propio: unos 51 kB en vez de 200.
- **CSP** en `<meta>`, solo en el build (el servidor de desarrollo necesita `ws://localhost`):
  - `connect-src` limitado a los hosts de Binance (y espejos), Twelve Data, Finnhub y `feeds.elpais.com`;
  - `script-src 'self'`.
  - **Si se añade un proveedor nuevo, hay que añadir su host en `vite.config.ts`.**
- **PWA**: también se buscan versiones nuevas al volver a la app (`visibilitychange`, como mucho cada 30 min). En el móvil el temporizador de 1 h se congela.
- Código muerto quitado: `goToMarkets` (el test usa `goToTab`) y `KIND_LABEL`.
- Probado con el build real en `vite preview`:
  - la CSP está presente;
  - cripto en vivo, noticias (2 titulares) y próximos anuncios cargan;
  - la búsqueda abre con el foco en el campo;
  - Ajustes y la tarjeta de clave de bolsa (AAPL sin clave) funcionan;
  - sin errores de CSP en consola.
- Detectado, previo a esto: al cerrar la búsqueda el foco va a `body`, no al botón. Pasa al bloque C.
- 306 tests; build OK.

### 2026-12-06 (Revisión general, bloque B: claridad para principiantes, rama `feat/claridad-principiantes`)
- **Bienvenida del primer uso** (`features/help/WelcomeCard.tsx`), encima del gráfico:
  - Contenido:
    - qué se está viendo ("el precio de Bitcoin, en dólares digitales");
    - qué es una vela y cuánto resume;
    - los colores de **la paleta elegida** (con las de daltonismo no son verde y rojo);
    - el subrayado con ⓘ;
    - qué hace "Lectura", con el aviso de que no es consejo.
  - Botones: "Ver la lectura" y "Entendido".
  - Ajuste nuevo `welcomeSeen`. "Volver a ver la bienvenida" (Aprende) ahora también la vuelve a enseñar, antes prometía algo que no existía.
  - El aviso suelto de las ayudas ya no sale si se ha visto la bienvenida.
- **Qué se está mirando**: línea bajo el nombre del mercado (`core/marketNames.ts`):
  - cripto: "Bitcoin · precio en dólares digitales (USDT) ⓘ";
  - divisas: "Cuántos dólares vale 1 euro";
  - acciones: "Acción o fondo de EE. UU. · precio en dólares".
- **Glosario**:
  - Entrada nueva "USDT (dólar digital)".
  - La de divisas menciona el cierre del 25-dic y el 1-ene.
  - La de medias dice cómo se llaman en otras apps (EMA 20, SMA 50).
- **Nombres de cripto** ("Bitcoin", "Ethereum"…) en la lista de favoritos y en la búsqueda, en vez de "USDT".
- **Búsqueda**: sección "Quizá buscas" que lleva palabras comunes a lo que la app puede enseñar:
  - oro, plata, petróleo, S&P, Nasdaq, Dow, Ibex, Europa → fondos de EE. UU.;
  - euro, libra, yen → divisas.
  - El texto de ejemplo dice "bitcoin, Apple, oro, euro…".
- **Precios diminutos** escritos enteros ("0,00000352") en vez de "0,0₅352".
- **Indicadores con nombres llanos**:
  - "Media rápida (20 velas)", "Media lenta (50 velas)", "Bandas de Bollinger", "RSI (fuerza del movimiento)", "MACD (impulso)";
  - leyenda: "Media 20", "Media 50", "Bollinger"…;
  - los mismos nombres en las lecturas.
- **Temporalidades**:
  - "1S" pasa a "1 sem" (se leía "1 segundo");
  - `aria-label` "Velas de 1 minuto"… (antes "1m" se leía "1 metro"), con el nombre largo en `TIMEFRAMES[].long` / `timeframeText()`;
  - "?" de temporalidad al final de la fila;
  - la temporalidad elegida se desplaza a la vista.
- **Tira del cursor**: "Abrió / Cerró" en vez de "Ap / Cie".
- **Indicadores**: icono de línea en vez de "ƒx", con texto "Indicadores" en pantallas grandes.
- **"Ver lectura"** en color al final de la franja de datos. En el móvil el botón "Lectura" sigue con icono solo: con texto, las temporalidades no cabían y la elegida quedaba tapada (visto en el navegador).
- **Índice** en "Lectura y datos" (Lectura · Datos · Anuncios · Noticias). Salto directo: el desplazamiento suave no avanzaba dentro de la hoja.
- **"Mis mercados"** (antes "Favoritos" bajo la pestaña "Mercados"); orden "Por cambio" (antes "% 24 h").
- Navegador a 375 px y en escritorio:
  - bienvenida, descripción, nombres, "1 sem" a la vista;
  - "Quizá buscas" con oro;
  - índice de la hoja;
  - EUR/USD sin clave.
- 313 tests (+7: `marketNames`, precios enteros).
- **Revisión de código (opus) y arreglos**:
  - precios diminutos redondeados a 4 cifras antes de escribirlos (0,00007 ya no sale "0,00006999"); con 3 ceros o menos se usan los decimales del mercado, ya redondeados;
  - la bienvenida va **encima** del gráfico (antes lo empujaba hacia abajo en el móvil) y "Ver la lectura" abre la hoja en el móvil o el panel lateral en escritorio;
  - para acciones: "el precio de AAPL (una acción o fondo de EE. UU.), en dólares"; "resume una hora / un día" con el artículo bien puesto;
  - "Quizá buscas" va después de Cripto y sin la palabra "sp" (saltaba con "spy", "spain"…);
  - el botón "Anuncios" del índice se oculta si no hay anuncios próximos;
  - "Ahora" en la tira del cursor solo para la vela en curso; en las cerradas, "Cerró".
- Comprobado otra vez a 375 px: bienvenida encima, "Ver la lectura" abre la hoja y la bienvenida queda vista.

### 2026-12-06 · Revisión C: legibilidad y accesibilidad (rama `feat/legibilidad-accesibilidad`)

- **Contraste (WCAG AA, 4,5:1 en texto)**:
  - botones violetas con texto blanco: nuevo token `--accent-solid` (#6d5ce8, 4,8:1). El violeta claro `--accent` daba 3,3:1 en oscuro y se queda para texto, bordes y puntos;
  - tema claro: subida #047a68, bajada #c62f3c y aviso #946000 (antes 3,2–3,7:1 sobre `--surface-2`). También cambian las velas en claro, algo más oscuras;
  - "Borrar caché": borde y texto rojos en vez de blanco sobre rojo (3,3:1).
- **Texto mínimo 12 px**: fuera `text-[10px]`/`text-[11px]` (avisos, títulos de sección, pestañas de abajo, pistas de tipos de gráfico, contador de indicadores). Títulos de sección con un solo estilo (`text-xs font-semibold tracking-wide uppercase`).
- **Zonas táctiles**:
  - temporalidades y botones de herramientas a 40 px en el móvil (36 en escritorio);
  - "?" de ayuda a 40 px (márgenes negativos, el texto no se mueve);
  - filtros de búsqueda, orden de "Mis mercados", "Ver por qué" y cerrar panel a 40 px; "Borrar" y "Cancelar" a 44;
  - píldora de estado: se ve igual, pero se toca en 42 px.
- **Lectores de pantalla**:
  - la píldora anuncia solo el cambio de estado ("En vivo"), no la hora en cada dato;
  - el resumen de la lectura deja de ser región viva (se repetía en cada vela);
  - la estrella dentro de las opciones de lista se oculta al lector (control dentro de otro control) y la búsqueda dice "en tus mercados".
- `motion-reduce` en el chevron de "Ver por qué" y en el interruptor.
- **Créditos** en Ajustes › Acerca de: de dónde salen los datos (Binance, Twelve Data, Finnhub, Cinco Días, Fed y BCE) y la licencia de idb.
- El foco ya volvía al botón del par al cerrar la búsqueda (comprobado; lo apuntado como pendiente era de antes de `LazyLayer`).
- Navegador a 375 px (oscuro y claro): la fila de temporalidades cabe con 40 px, la píldora mide 42 px y anuncia "En vivo", y el foco vuelve al cerrar la búsqueda. 313 tests.
- Revisión propia del diff (el agente revisor se colgó): la muestra de paleta de Ajustes usaba aún los colores claros viejos; la estrella oculta al lector ya no se queda con el foco al hacer clic; temporalidades a 36 px en escritorio, como las herramientas.

### 2026-12-07 · Revisión E1: "¿Es normal este movimiento?" (rama `feat/movimiento-normal`)

- `src/core/moveContext.ts`: compara el cambio de la última vela cerrada con el de las anteriores (hasta 200, mínimo 30) del mismo mercado y temporalidad:
  - movimiento típico = mediana del tamaño de los cambios;
  - `rank` = parte de las velas anteriores que se movieron menos;
  - tramos: tranquilo (< 50 %), normal, grande (≥ 80 %), muy poco habitual (≥ 95 %).
  - Sin red: usa las velas que ya tiene el gráfico; vale para cripto, bolsa y divisas.
- Va en `SignalReport.move` (se calcula en `readSignals`).
- `MoveCard` en la lectura, tras el resumen: veredicto en palabras, "subió/bajó un X %; lo habitual es moverse un Y % por vela", barra de tranquilo a muy poco habitual, y "solo compara tamaños: no dice por qué se movió ni si seguirá".
- Glosario: "Movimiento normal (volatilidad)" en "Los datos".
- 320 tests (+7 en `moveContext.test.ts`). Navegador a 375 px: BTC 1 h, "Un movimiento normal… bajó un 1,00 %; lo habitual… 0,50 %… mayor que el 74 % de las 200 velas anteriores".

### 2026-12-07 · Revisión E2: compartir el gráfico (rama `feat/compartir-grafico`)

- Botón **Compartir** (flecha hacia arriba) junto a la estrella en la cabecera.
- Imagen PNG compuesta en `features/share/shareImage.ts`:
  - cabecera con mercado y nombre, precio, cambio con su color y "Velas de 1 hora · fecha y hora";
  - el gráfico tal como se ve (`ChartController.screenshot()` → `takeScreenshot()` de lightweight-charts);
  - pie con la fuente, el crédito de TradingView Lightweight Charts™ y "no es asesoramiento financiero". Su alto se calcula según las líneas: en el móvil eran 3 y se cortaban.
- En el móvil abre el menú de compartir del sistema (`navigator.share` con el archivo y el enlace a este mismo gráfico). Donde no se puede compartir un archivo (escritorio), descarga la imagen y copia el enlace. Cancelar el menú no cuenta como error.
- `chart/activeChart.ts`: registro del gráfico visible, para pedir la imagen sin tocar lightweight-charts fuera de `chartController`.
- Navegador a 375 px: imagen de 876×1568 (pantalla ×2), pie completo. No he probado el menú de compartir real: el panel del navegador no lo tiene.
- 321 tests (+1, nombre del archivo).

### 2026-12-07 · Revisión E3: mapa del día de cripto (rama `feat/mapa-cripto`)

- "Mapa del día: qué se mueve hoy en cripto" bajo el buscador de "Mis mercados" abre una hoja (capa `heatmap`, carga por partes).
- Contenido: las 30 criptomonedas en USDT con más volumen en 24 h, en cuadrícula (3 columnas en el móvil, 5 en pantallas grandes):
  - color por cambio en 24 h, en 3 intensidades con cortes 0,5 %, 2 % y 5 %;
  - "N suben, M bajan y K casi no se mueven";
  - las palabras de color siguen la paleta elegida.
  - Tocar abre su gráfico.
  - Aviso: "es una foto, no una recomendación".
- `core/heatmap.ts` (con tests) deja fuera:
  - dólares digitales, de la lista y por forma: ~1 $ y menos de un 1 % de rango en el día (RWUSD, U…);
  - apalancados;
  - acciones tokenizadas (NVDAB, MSTRB…: 5+ letras acabadas en B).
- Datos: `fetchAllTickers` (`ticker/24hr?type=MINI` de todo el mercado, peso 80) con caché de 1 minuto en `loadAllTickers`.
- Nombres nuevos en `marketNames` (Hyperliquid, Zcash, Hedera, oro digital…).
- 326 tests (+5). Navegador a 375 px: mapa con 30 monedas, sin dólares digitales ni acciones; Ethereum abre su gráfico y la hoja se cierra.

### 2026-12-07 · Noticias 2b: relevancia (rama `feat/noticias-relevancia`)

- Datos: 135 noticias únicas de Cinco Días (portada y mercados, 6 y 7 de diciembre), con las etiquetas contadas.
  - Salen "Nvidia Corporation", "Apple", "Google", "Bitcoin", "Ethereum", "Berkshire Hathaway", "Novo Nordisk" y "BCE".
  - Los índices (IBEX 35, S&P 500, NASDAQ…) salen en todas las crónicas.
- `mentions()` mira el titular por palabras enteras, como antes. Las **etiquetas** cuentan aparte, una a una y **por igualdad exacta**: "Apple Music" ya no es Apple. Antes se juntaban con el titular en un solo texto.
- `IGNORED_TAGS`: índices, "Mercados financieros", "Bolsa", Brent, Wall Street, "Economía"… nunca cuentan como tema.
- Alias sacados de etiquetas reales:
  - Nvidia Corporation → NVDA;
  - Berkshire Hathaway / Warren Buffett → BRK.B y BRK.A;
  - Novo Nordisk / Wegovy / Ozempic → NVO.
- Fondos de "Quizá buscas", **solo por titular**: SPY (S&P 500, Wall Street), QQQ, DIA, EWP (Ibex), VGK, GLD ("precio del oro", nunca "oro" a secas), SLV y USO (petróleo, Brent, OPEP).
- Tests de falsos positivos (Visa, Target, Block, "bodas de oro", "30 euros", "Apple Music") y uno sobre los feeds guardados: ningún mercado concreto casa con más del 30 % de las noticias, y las etiquetas ignoradas existen de verdad.
- 329 tests. Navegador: BTC enseña solo "La IA amenaza los cimientos de bitcoin…" como suya; el resto queda en "Economía hoy".

### 2026-12-07 · Noticias 2c: "¿Qué es…?" en los titulares (rama `feat/noticias-glosario`)

- 12 entradas nuevas en el glosario:
  - sección **Economía**: Fed, BCE, IPC, PIB, recesión, prima de riesgo, aranceles, OPEP (junto a banco central y tipos de interés);
  - sección nueva **La Bolsa**: Wall Street, Ibex 35, opa, salida a Bolsa (OPV).
- Preguntas concordadas ("¿Qué es la Fed?", "¿Qué son los aranceles?", "¿Qué es una opa?").
- `data/news/newsTerms.ts`: frases inequívocas por palabra entera.
  - Fuera quedan "resultados", "bonos", "dividendo" e "inflación" a secas.
  - **Como mucho un «¿Qué es…?» por titular**: el término que aparece antes.
  - Solo en titulares en español.
- `NewsList`: el botón va **debajo del enlace, fuera de él** (un control dentro de otro no se puede usar bien con teclado ni lector de pantalla), con 40 px de alto, y abre la ayuda encima de la hoja.
- Texto largo de la ayuda "noticias" con la propuesta de UX: una noticia no prueba que sea la causa del movimiento.
- Sobre 84 titulares reales (6 y 7 de diciembre), 8 llevan «¿Qué es…?», todos correctos: Wall Street, BCE, Ibex, PIB, salida a Bolsa.
- Tests de falsos positivos: "bono social", "resultados electorales", "fedatario", "tipos de interesados"…
- 333 tests. Navegador a 375 px: "El Ibex se decanta por las subidas…" → "¿Qué es el Ibex 35?" abre su explicación.

### 2026-12-07 · Avisos de precio con la app abierta (rama `feat/avisos-precio`)

- **Campana** en la cabecera, junto a compartir, con el número de avisos de este mercado. Abre la hoja "Avisos de precio" (capa `alerts`, carga por partes).
- **Hoja**:
  - "Avísame cuando llegue a" con un solo número: la dirección sale del precio actual, sin preguntar "¿por encima o por debajo?";
  - atajos −5 %, −2 %, +2 % y +5 %, y una vista previa ("Te avisaremos si sube hasta X (+0,01 % desde ahora)");
  - lista de avisos de este mercado (con lo que falta) y de otros (tocar abre su gráfico);
  - "Ya saltaron" (los 10 últimos);
  - un botón opcional para las notificaciones del sistema; el permiso lo da la persona en su navegador.
  - Dice claramente que **solo funciona con la app abierta** (o en segundo plano en el mismo aparato) y, en acciones y divisas, solo con su gráfico abierto. Un aviso no es una señal de compra ni de venta.
- **Lógica pura** `core/alerts.ts` (con tests): dirección, cuándo salta, distancia y `parseUserPrice`, que lee "50.000", "1.234,5", "0,00001234" o "1.08".
- **Almacén** `state/alertsStore.ts` (persistido como `cvt:alerts`): máximo 20 avisos.
- **`AlertWatcher`** comprueba en cada tick, como mucho una vez por fotograma:
  - usa el precio del gráfico abierto si llega en vivo, y los precios en vivo de la lista;
  - **nunca los guardados en caché**;
  - al saltar: aviso en pantalla durante 15 s con "Ver", vibración, y notificación del sistema si hay permiso y la app está en segundo plano.
- Los mercados con aviso se añaden al WebSocket de la lista: un aviso de cripto se vigila aunque no sea favorito.
- **Cabecera**: el grupo izquierdo pasa de 60 % a 76 % de ancho. Con tres iconos se cortaba "BTC/US…"; la píldora de estado ya se acorta sola.
- 338 tests (+5). Navegador a 375 px: dos avisos a ±3 $ de BTC; el de bajada saltó al segundo ("🔔 BTC/USDT ha bajado a 46.914,48 (ahora 46.912,79) · Ver"). Pasó a "Ya saltaron", la campana marcó 1 y la lista se actualizó.
- No probado: la notificación del sistema con la app en segundo plano, y un móvil real.

### 2026-12-07 · Comparar criptomonedas (rama `feat/comparar`)

- "Comparar criptomonedas" en "Mis mercados" (bajo el mapa del día) abre una hoja (capa `compare`, carga por partes).
- **Contenido de la hoja**:
  - de 1 a 4 criptomonedas en USDT, todas desde **0 %** para comparar precios muy distintos;
  - empieza con la del gráfico abierto y bitcoin (o bitcoin y ether);
  - se añaden desde favoritos y las más conocidas;
  - periodo de 1 día (velas de 15 min), 7 días (1 h), 30 días (4 h) o 1 año (1 d);
  - resumen ordenado ("En 30 días: Solana −31 %, Bitcoin −38 %");
  - aviso: "cuenta lo que ya pasó… no es una recomendación".
- `core/compare.ts` (con tests): `normalize`, `totalChange`, `alignStarts`. Recorta al tramo común: una moneda listada hace 3 días no se compara con 30 días de otra.
- `chart/compareChart.ts`: segundo módulo con lightweight-charts (anotado en CLAUDE.md).
  - Líneas con colores Okabe-Ito de los indicadores y línea discontinua del 0 %; escala en % es-ES.
  - Sin arrastrar ni hacer zoom: en el móvil movería la hoja.
  - Conserva el logo de TradingView.
- `data/compare.ts`: velas de Binance (peso 2 por moneda, sin caché).
- **Solo cripto**: comparar acciones gastaría consultas de la clave gratuita.
- 343 tests (+5). Navegador a 375 px: Solana y Bitcoin en 30 días; al añadir Ethereum y pasar a 1 año: Bitcoin −48 %, Ethereum −53 %, Solana −54 %.

### 2026-12-07 · Micro-lecciones (rama `feat/micro-lecciones`)

- **Ajustes › Aprende** empieza con "Lecciones de 2 minutos": 6 lecciones (leer una vela, temporalidades, tendencia y medias, RSI y sobreventa, volumen, y "Por qué nadie acierta siempre"). Las terminadas llevan ✓. Debajo, el glosario con su propio título.
- **Cada lección** se abre en una hoja (capa `lesson-<id>`, carga por partes):
  - 3 pasos cortos con dibujo propio (SVG en `features/lessons/LessonArt.tsx`) y "Saber más", que abre la ficha del glosario encima;
  - barra de progreso;
  - una pregunta final: al responder se marca ✓ o ✗ y se explica el porqué de **cada** opción;
  - "Terminar" o "Siguiente lección" (con el título debajo), que la abre en la misma hoja.
- **Contenido** en `core/lessons.ts`. Los tests comprueban que cada pregunta tiene exactamente una respuesta correcta, que todas las opciones explican el porqué, que los ids son únicos y que existen las fichas del glosario enlazadas.
- Las lecciones hechas se guardan en `settingsStore` (`lessonsDone`, persistido y saneado al cargar).
- En **Lectura**, antes del aviso legal: "🎓 Aprende a leer esto: lecciones de 2 minutos" abre "Tendencia y medias".
- 348 tests (+5). Navegador a 375 px: las 6 lecciones de principio a fin, ninguna etiqueta de los dibujos se sale, la lista marca las 6 con ✓ y el enlace de Lectura abre la lección.
- Arreglado al probar: el botón "Siguiente: <título>" ocupaba 3 líneas; ahora es "Siguiente lección" con el título pequeño debajo.

### 2026-12-07 · Lectura sin velas provisionales (rama `fix/lectura-velas-provisionales`)

- **Problema**: en bolsa y divisas con precio al segundo (Finnhub), si Twelve Data va por detrás se rellenan hasta 5 velas planas sin operaciones para poder abrir la vela actual. La lectura de indicadores las contaba como cerradas, como si el precio se hubiera quedado quieto, y podía decir "sin tendencia" o "volumen bajo" por error.
- **Arreglo**:
  - Esas velas llevan ahora la marca `provisional` (`Candle.provisional`, puesta en `liveMerge.applyTrade`).
  - La lectura corta en la primera provisional con `untilProvisional` (`core/candleClosed.ts`), así que se queda en la última vela confirmada.
  - `mergeCandles` sustituye el relleno aunque la vela oficial sea idéntica (compara también la marca), para que la marca no se quede pegada.
- 351 tests (+3). No probado en el navegador: necesita la bolsa abierta y las claves (es lógica interna y está cubierta por tests).

### 2026-12-07 · Historia más antigua en acciones y divisas (rama `feat/historia-acciones`)

- Al arrastrar el gráfico hacia la izquierda en bolsa o divisas se cargan **1000 velas más** con Twelve Data. Antes, `StockFeed.loadOlder` devolvía una lista vacía y el gráfico se quedaba en las 1500 velas iniciales.
- **Coste**: 1 consulta por página (`time_series` con `end_date` = primera vela que se ve, en UTC). Se piden 1001 y se descarta la de `end_date` si viene incluida, para que una página llena no parezca el principio del listado.
- **Nunca toca la reserva** de consultas para abrir gráficos: si quedan `RESERVE + 20` o menos, no consulta y falla. El gráfico reintenta con espera creciente (máximo 30 s) sin avisar.
- "No data is available" antes del primer dato equivale al principio del histórico.
- `OLDER_PAGE` pasa a `core/types.ts` y lo comparten `chartController` y `stockFeed`.
- 353 tests (+2: la petición con `end_date` y la página llena; sin consultas de sobra no se consulta).
- **No probado con datos reales**: este navegador no tiene la clave de Twelve Data. Pendiente de comprobar que `end_date` se respeta en 1m, 1h y 1D.

### 2026-12-07 · Práctica con datos reales en las lecciones (rama `feat/practica-lecciones`)

- Tras responder la pregunta de una lección aparece, si hay datos al día, **"🧪 Practica con SOL/USDT ahora"**: una pregunta igual, con el gráfico abierto. Es opcional, sin puntuación, y no cuenta para el ✓ de la lección.
  - **vela**: la última vela que ya terminó (con su hora), ¿subió, bajó o acabó igual? (igual = mismos precios a los decimales que se ven).
  - **tendencia**: la lectura de tendencia del panel.
  - **RSI**: zona del RSI con los **mismos cortes que el panel** (80/20 en tendencia, y se explica).
  - **volumen**: veces lo habitual con el mismo corte (×2 en velas de 1 y 5 min).
- **Sin práctica**:
  - "temporalidad": la crítica señaló que su lección va de la "lupa", que el cambio se mide contra el cierre anterior (con hueco puede contradecir el color) y que los percentiles no se pueden deducir.
  - "riesgo".
- **Coherencia**:
  - `SignalReport.last` (la vela leída) y `Reading.zone` (valor y cortes de RSI y volumen) salen de la misma lectura que el panel.
  - Los valores que caen justo en un corte al redondear se muestran con un decimal más ("69,6", "1,46").
- **Datos**: la pregunta se congela al tocar el botón, y no se ofrece con datos guardados (`dataAt`) ni sin lectura. Desde Ajustes en el móvil funciona porque el gráfico sigue montado.
- **Arreglo de las preguntas de las lecciones**: la respuesta correcta era **siempre la primera**. Ahora cambia de sitio, y un test lo comprueba.
- Crítica previa con un agente `Plan` (opus); se aplicaron sus puntos 1–7.
- 361 tests (+8). Navegador a 375 px:
  - SOL/USDT 1 h: "la de 7 dic 2026, 13:00… Abrió a 62,23 y cerró a 61,56: bajó".
  - Tendencia, RSI (52, cortes 30/80) y volumen (×1,5 alto) coinciden con el panel de Lectura.

### 2026-12-08 · Prueba con la clave real: historia hacia atrás en acciones y divisas
- El navegador del panel había vuelto a perder las claves. El usuario las pegó otra vez. La de Twelve Data solo se guarda si Twelve Data la acepta: la primera vez no se guardó, y no se sabe por qué, porque recargué la página y se perdió el mensaje.
- **Resultado** (al arrastrar al principio del gráfico; 1000 velas más cada vez):

  | Mercado | Temporalidad | Llegan | Empalme |
  |---|---|---|---|
  | AAPL | 1 h | jul-2025 → ene-2026 | Viernes 30-ene 20:30 → lunes 2-feb 14:30 UTC, correcto |
  | AAPL | 1 m | 2 páginas seguidas, del 24 al 30 de noviembre | Bien |
  | AAPL | 1 d | 2009 → 2013 | Se descarta bien la vela de `end_date` |
  | EUR/USD | 1 h | Sí | Bien |
  | EUR/USD | 1 m | Sí | Bien |

  - Ningún caso tuvo velas repetidas ni desordenadas. `end_date` se respeta en 1m, 1h y 1D.
- **Límite por minuto**: tras cambiar rápido de temporalidad (6 consultas en un minuto), la página de 1D falló una vez. Al mover un poco el gráfico se reintentó y llegó. Es lo previsto: tras un fallo, el reintento espera al siguiente movimiento (2 s como mínimo, creciendo hasta 30 s).
- **Hallazgo aparte, que no es de esta función**: Twelve Data da velas de EUR/USD **también en fin de semana**, con precios que se mueven (24 velas el sábado 5-dic en 1h, pedidas directamente a la API). Ya salían antes en la serie normal. La app da el mercado de divisas por cerrado esos días, así que se contradicen. Queda pendiente decidir si se ocultan.
- Sin cambios de código.

### 2026-12-08 · Divisas sin velas con el mercado cerrado (rama `fix/divisas-fin-de-semana`)
- El usuario pidió ocultar las velas de fin de semana. **Twelve Data da velas de divisas con el mercado cerrado en todas las temporalidades**, comprobado con EUR/USD: 1h y 4h el sábado y el domingo enteros, y velas diarias de sábado y de domingo.
- `core/marketHours.ts` → `fxTradingCandles(candles, intervalSec)`:
  - **De menos de un día**: fuera las velas sin ningún momento con el mercado abierto. Se queda la que toca la apertura del domingo o el cierre del viernes, a las 17:00 de Nueva York; el cambio de hora sale solo.
  - **Diarias**: fuera las de sábado, domingo, 25-dic y 1-ene (fecha UTC de la vela).
  - **Semanales**: sin tocar, porque dentro de cada vela no se puede separar el fin de semana.
- **Se aplica en dos sitios**: al recibir de Twelve Data (`fetchTdSeries`) y al leer la caché (copias antiguas).
- **Gráfico**: una tanda de historia con menos de 1000 velas ya no se toma como el principio. Las de divisas llegan con unas 712. Ahora el principio es una tanda vacía, que cuesta una petición más.
- **Navegador, con la clave real**:
  - EUR/USD 1h: 0 velas de sábado ni de domingo antes de la apertura.
  - Dos tandas de historia de 712 velas cada una, sin cortarse.
  - EUR/USD 1d: de viernes salta a lunes.
- 368 tests (+7).
- **Revisión de código** (`general-purpose`, opus). Encontró **3 fallos en 1 m**: un fin de semana son unas 2.880 velas, más que una petición de 1000–1500, así que la petición podía caer entera en el fin de semana y llegar vacía tras el filtro.
  1. La historia hacia atrás se daba por terminada al llegar a la apertura del domingo.
  2. Al reabrir el domingo, el gráfico se sustituía por las 5 velas de la apertura.
  3. Al abrir 1 m por primera vez en fin de semana salía "Twelve Data no tiene velas…" y se paraba.
- **Arreglo**:
  - `fxEndDate` (`twelveData.ts`, sin red, con tests): si lo pedido acaba con el mercado cerrado, se pide hasta el último cierre (`fxClosedEnd`).
  - `StockFeed.load()`: en divisas, si entre la última vela y la primera nueva el mercado estuvo cerrado, se continúa la serie.
- **También aplicado de la revisión**:
  - En las velas diarias, el precio al segundo ignora el 25-dic y el 1-ene entre semana.
  - El filtro recuerda el resultado por hora: miles de velas de 1 m sin repetir la cuenta con `Intl`.
  - Comentario de `OLDER_PAGE` actualizado.
- **Navegador, EUR/USD 1 m**: tres tandas hacia atrás (1000, 219 y 1000). El empalme pasa del viernes 21:59 al domingo 22:00 UTC, con 0 velas de fin de semana y la historia sin cortarse.
- 375 tests.
- Fusionada como PR #34 (squash `b9d3eac`).

### 2026-12-08 · Preparar la publicación en Cloudflare y tutorial para amigos (rama `feat/cloudflare-y-tutorial`)
- El usuario dijo "Sí, prepáralo" a Cloudflare y pidió un **tutorial** para sus amigos, hecho desde cero y mantenido a la par de cada cambio.
- **Cloudflare Workers con archivos estáticos** (plan gratis). No Pages: Cloudflare recomienda Workers para proyectos nuevos y el mismo Worker sirve la app y el proxy.
  - `wrangler.jsonc`: `assets.directory: ./dist` y `run_worker_first: ["/api/*"]`. Todo lo demás lo sirve Cloudflare sin pasar por el Worker, que es gratis y no cuenta en las 100.000 peticiones al día.
  - **El nombre (`candleviewtrade`) fija la dirección `*.workers.dev`.** Cambiarlo cambia el origen y los amigos perderían claves, favoritos y ajustes.
  - `public/_headers`: nosniff, `Referrer-Policy: no-referrer`, `noindex`, `frame-ancestors 'none'` y Permissions-Policy. `/assets/*` es inmutable un año, y `sw.js` sigue con `max-age=0`.
  - `public/robots.txt` lo bloquea todo: es una app para amigos, no una web pública.
- **Proxy RSS `/api/rss?f=<id>`** (`worker/`):
  - Solo admite ids de una lista cerrada, `src/data/news/feeds.ts`, compartida con el cliente. No hay URL libre, así que no puede usarse como proxy abierto.
  - Las redirecciones son manuales, como mucho 3, y solo a los hosts del propio feed (evita SSRF, p. ej. a 169.254.x).
  - Tiempo de espera de 6 s y tope de 2 MB, contando los bytes del flujo.
  - El charset sale de la cabecera o de la declaración XML.
  - Devuelve **JSON ya extraído** (título, enlace https, fecha y etiquetas), no el XML: menos bytes y nada de HTML ajeno en el cliente.
  - Guarda una copia en memoria del isolate durante 10 min y, si falla el origen, sirve la copia vieja. La Cache API no funciona en `workers.dev`; se usa `cf.cacheTtl` en el fetch.
  - Rechaza las peticiones desde otras webs con `Sec-Fetch-Site`: 403.
  - Cabeceras: `CSP default-src 'none'; sandbox`, nosniff, y `no-store` en los errores.
  - El módulo principal (`worker/index.ts`) solo exporta el manejador. Wrangler toma cualquier otra exportación como punto de entrada ("Incorrect type for map entry"), así que la lógica va en `worker/proxy.ts`.
  - Feeds solo por proxy: Expansión (mercados), La Vanguardia, 20minutos y elDiario.es (economía), CriptoNoticias, DiarioBitcoin y BeInCrypto. Cinco Días sigue directo. **Todavía no se usan en el cliente**: eso es la PR siguiente.
- **CSP**: el script del tema en línea de `index.html` estaba bloqueado en todos los builds, por `script-src 'self'`, desde que se añadió la CSP (bloque D). El destello del tema equivocado volvía en producción. Se ha movido a `public/theme-init.js`.
- `npm run build` también comprueba los tipos del Worker (`tsconfig.worker.json`). `npm run deploy` hace el build y publica. `npm run cf:dev` prueba en local con `wrangler dev` (sin cuenta).
- npm 12 bloquea los scripts de instalación: `allowScripts` en `package.json` aprueba esbuild y workerd, que necesita wrangler.
- **Probado en local con `wrangler dev` (sin cuenta)**:
  - Los 8 feeds dan 200 con los acentos bien.
  - Otra web: 403. Id desconocido: 400. Otra ruta: 404.
  - La segunda petición sale de memoria (33 ms).
  - La app carga en vivo y el proxy devuelve 52 noticias.
  - Con Edge sin ventana: service worker activo, instalable sin errores, abre sin red y la consola sin errores.
- `docs/TUTORIAL.md`: guía para un amigo sin formación. Cubre abrir e instalar (Android, iPhone y PC), lo básico, las claves gratis, mercados, lectura, herramientas, ajustes, problemas y "Novedades". **Falta la dirección publicada.** Nueva regla permanente en `CLAUDE.md`: mantenerlo al día en la misma PR.
- **Revisión de código** (`general-purpose`, opus). No encontró fallos que impidan fusionar ni huecos de SSRF o de proxy abierto. Arreglado:
  - **Titulares con `<` o `>`**: "El Ibex &lt; 10.000…" perdía el texto, porque se decodificaba antes de quitar etiquetas. Ahora se quitan primero las etiquetas reales.
  - **`linkHosts` no se usaba**. Ahora un titular solo pasa si su enlace es de los dominios del medio. Un `guid` con `isPermaLink="false"` ya no vale como enlace.
  - **Medio caído**: cada visita esperaba los 6 s del tiempo máximo. Ahora se reintenta al cabo de un minuto, y la copia vieja dura como mucho 24 h.
  - Menores:
    - fechas con `CET`/`CEST`;
    - `charset="…"` entre comillas;
    - se cierra el cuerpo de las redirecciones y de los errores;
    - tope de 1 MB, por los 10 ms de CPU;
    - entidades escapadas dos veces (`&amp;eacute;`).
  - Tutorial: «¿Cuándo falla?» (no «Ver por qué»), horario de la bolsa con el cambio de hora, y avisos en segundo plano en el móvil no garantizados.
- Comprobado otra vez en `wrangler dev`: los 9 feeds devuelven titulares (10–60) con los acentos bien.
- 391 tests.

### 2026-12-08 · Publicada en Cloudflare con Access (rama `fix/pwa-con-access`)
- El usuario prefirió que **solo entren las personas que él elija** y conectó Cloudflare a su GitHub (Workers Builds).
  - Hubo un tropiezo: al principio cogió la opción de **clonar por URL**, que crea un repositorio nuevo («A repository with that name already exists»). La buena es «Continue with GitHub» y elegir el repositorio de la lista.
- Configuración:
  - proyecto `candleviewtrade`, build `npm run build`, deploy `npx wrangler deploy`;
  - Preview builds desactivados;
  - **Protect with Cloudflare Access**: alcance «All traffic» y política «Cloudflare account».
  - La política «Email domain» se descartó: con Gmail dejaría entrar a cualquiera.
- La primera build salió bien en 1 min 31 s, con Node 24.22.1 y npm 10.9.2. Dirección: https://candleviewtrade.aguilarlara96.workers.dev.
- Comprobado con `curl` sin sesión: `/`, `/sw.js`, `/manifest.webmanifest` y `/api/rss` dan 302 al inicio de sesión de Access.
- **Arreglo**: `useCredentials: true` en VitePWA. El manifiesto se pide sin cookies si no lleva `crossorigin="use-credentials"`, Access lo redirige al login y no se podría instalar.
- Tutorial:
  - la dirección;
  - el paso de entrar con correo y código;
  - en el iPhone, la app instalada pide el código otra vez;
  - dos entradas en «Si algo no va bien»;
  - una línea en Novedades.
- **Amigos (mismo día)**: el usuario creó la política «Amigos» con correos.
  - La entrada por código (One-time PIN) **pedía un plan de Zero Trust**. El usuario eligió el plan Free (0 €).
  - Después activó One-time PIN en Identity providers y en Login methods de la app.
  - Comprobado con `curl` sin sesión: 302 a la página de entrada, que ahora tiene un campo de correo y «login code».
- **Primera entrada con código (mismo día)**: el código de Access **tardó varios minutos** en llegar a Gmail, pero llegó y el usuario entró. La configuración se revisó con «Policy tester» (allowed) y «Login methods» (solo One-time PIN, con autenticación instantánea). El tutorial avisa de que puede tardar.
- **Instalada (mismo día)**: el usuario la instaló como app en su **PC** y en su **móvil**, con Access delante. El manifiesto con credenciales funciona. Desde ahora, cada fusión en `main` llega a los aparatos con el aviso «Hay una versión nueva · Actualizar».

### 2026-12-08 · Noticias con más medios por el intermediario (rama `feat/noticias-proxy`)
- El usuario pidió meter los medios nuevos. **Crítica (Plan, opus)**, aplicada:
  - Los medios de cripto inflan «Menciona…» y sus titulares suenan a recomendación.
  - Hace falta un filtro de opinión y de secciones.
  - El medio que más publica llenaría la lista.
  - Una sesión de Access caducada se confundiría con «sin red».
  - Conviene cargar los medios nuevos solo al abrir.
- **Revisados con titulares reales** (`wrangler dev`):
  - Expansión: 52 titulares, casi todos de `mercados`, y alguno de `opinion` o `podcasts`.
  - La Vanguardia: 60, de `economia`, `dinero` y `local`.
  - 20minutos: 39, todos bajo `/lainformacion/`, 5 con la etiqueta «Opinión».
  - elDiario.es: muy político («la motosierra de PP y Vox»). **Fuera**: la app tiene que ser neutral.
  - CriptoNoticias: 7 de 10 «Solo para usuarios registrados». **Fuera**.
  - DiarioBitcoin y BeInCrypto: **fuera**, por titulares de predicción o recomendación y mucha IA y tecnología.
  - Las noticias de cripto llegan por Expansión, que etiqueta «Bitcoin» y «criptomonedas», y por Cinco Días.
- **Worker** (`worker/`, `feeds.ts`):
  - `skipItem` quita opinión, contenido de pago y patrocinado, y las secciones de `skipSections`.
  - `cleanLink` quita `utm_*`, `fbclid` y `#` de los enlaces.
  - 30 titulares por medio.
  - `Cache-Control: private`, porque va detrás de Access.
  - Rutas nuevas: `/api/ping` (204) y `/api/entrar` (302 a `/`).
- **App**:
  - `fromProxy` no se fía de la respuesta: el medio sale de `feeds.ts`, comprueba `body.feed`, los enlaces tienen que ser de los dominios del medio y vuelve a pasar `skipItem`.
  - `loadSpanishNews({ proxy })`: Cinco Días al montar, sin gastar peticiones del Worker; los otros medios, **solo al abrir Noticias**. Hay dos `useNews` (`es` y `es+`) y se usa el segundo cuando llega.
  - `mergeNews` quita titulares casi iguales: al menos el 80 % de palabras en común y menos de 6 h de diferencia.
  - `diversify`: como mucho 2 titulares por medio entre los 5 primeros.
  - `NewsResult` cambia `partial` por `missing`, `sources` y `auth`. El pie dice «Fuentes: …» y, si hace falta, «X no ha respondido».
  - El contador de la cabecera pasa a ser «Más de 5» como mucho.
  - **Sesión caducada**: la app instalada se abre desde el service worker, sin pasar por Access. Con la sesión caducada parece que todo va bien, pero no llegan versiones nuevas ni los medios del intermediario.
    - `useAccessCheck` (`pwa.tsx`) comprueba `/api/ping` con `redirect: 'manual'` al abrir y al volver a la app, como mucho cada 30 min y solo en producción.
    - Si ha caducado, sale el aviso «Tu acceso a la app ha caducado · Volver a entrar», que lleva a `/api/entrar`. Esa ruta no la intercepta el service worker, así que pasa por Access, pide el código y vuelve a la app.
    - Noticias muestra también una nota con el mismo enlace.
- **Desarrollo**: `apiDevPlugin` en `vite.config.ts` sirve `/api/*` con `handle()` del Worker en `npm run dev` y en `vite preview`.
- Probado en el navegador (`npm run dev`), con BTC:
  - «Menciona el bitcoin» pasa de 1 titular a 4, de Cinco Días, Expansión y La Vanguardia;
  - en «Economía hoy» hay medios mezclados;
  - pie: «Fuentes: Cinco Días, Expansión, La Vanguardia y 20minutos».
- Textos actualizados: ayuda «Noticias», Ajustes › De dónde salen los datos y el tutorial, con su línea en Novedades.
- **Revisión de código** (opus), aplicada:
  - **Titulares casi iguales**: se comparan todas las palabras («no», «a», números), con los mismos números y negaciones, Jaccard ≥ 0,8, y **solo entre medios distintos**. Antes «sube» y «no sube», o «90.000» y «85.000», se juntaban.
  - **Sesión caducada**: `looksLikeLogin` (`core/access.ts`) da por caducada una redirección, un 401/403 o un HTML 200.
  - La comprobación solo cuenta una respuesta clara: si falla la red, se repite la próxima vez.
  - Intermediario: 10 s de tiempo máximo en la app, porque el Worker ya espera 6 s al medio.
  - Los medios nuevos solo se piden con Noticias **abierta**.
  - Fuera también `/opiniones/` y `/blogs/` (20minutos, Expansión).
  - Las copias guardadas se vuelven a filtrar con `skipItem`.
- **Pendiente de probar en el iPhone**: que «Volver a entrar» funcione desde la app instalada. La página de Access está fuera de la app y quizá guarde la cookie aparte. El tutorial ya explica el plan B: entrar en Safari y volver a abrir la app.
- 403 tests.

### 2026-12-08 · Botones «Último mes» y «Todo» (rama `feat/mes-y-toda-la-historia`)

- **Petición**: «que se pueda ver de hace un mes y de toda su historia». El usuario eligió botones de periodo (no velas mensuales) que encuadran y eligen solos el tamaño de vela.
- **Qué hace**:
  - «Último mes» (en el móvil «Mes») pasa a velas de **1 día** y encuadra los últimos 30 días.
  - «Todo» pasa a velas de **1 semana** y encuadra desde la primera; si faltan años, el gráfico los pide por tandas (el mecanismo de "arrastrar a la izquierda") y vuelve a encuadrar al llegar cada tanda.
  - Aviso breve al pulsar («El último mes: cada vela es 1 día»), porque si no solo se enciende la chip «1D»/«1 sem».
  - Los botones van **fuera de la fila que se desplaza**, a la derecha, para que se vean en el móvil.
- **Código**:
  - `src/chart/viewRange.ts`: cálculo puro de desde qué vela encuadrar y si falta historia, con tests.
  - `chartController.ts`: `requestView(view, tf)` guarda el encuadre pendiente y lo aplica cuando llega el histórico de esa temporalidad (`applyInitialRange`, `prependHistory`, `markFresh`).
    - Sobrevive solo al `reset` de la temporalidad que lo acompaña (`awaitReset`); otro cambio (otro mercado u otra temporalidad) lo anula.
    - Tocar, arrastrar o usar la rueda sobre el gráfico lo cancela: manda el usuario.
    - Con la copia guardada se encuadra pero se espera a la de la red (`markFresh`, llamado desde `onFresh`) para pedir más historia.
    - `minBarSpacing` baja a 0,1 solo en «Todo» y vuelve a 0,5 en cada `reset`: en 1 m con 0,1 un escritorio pediría página tras página hasta 20.000 velas.
    - Fallos al pedir historia: los pasajeros (red, límite por minuto, con su `waitMs`) se **reintentan solos** con un temporizador (sin desplazar, nadie más volvería a pedir); a los 5 fallos o con un fallo sin arreglo (`day`, `key`) se queda con lo que hay.
  - **Arreglo de paso** (`stockFeed.loadOlder`): antes de la primera vela Twelve Data contesta **404 "Data not found"**; ahora es «principio del histórico» (lista vacía). Antes se trataba como fallo y se reintentaba sin fin al llegar al principio, gastando consultas.
- **Crítica (Plan, opus)** antes de cerrar: de ahí salieron la copia guardada que nunca terminaba, el `minBarSpacing` global, los reintentos, el encuadre que saltaba a otro mercado, ceder el control al tocar, 1 día en vez de 4 h para el mes (en el móvil 4 h eran 180 velas de 2 px) y sacar los botones de la fila.
- **Probado en el navegador**: Apple «Todo» → 2.401 velas semanales desde 1980-12-08, completo y sin fallos; BTC «Todo» → desde 2017-08-14; «Último mes» → desde el 8–9 nov en 1D; tocar el gráfico y cambiar de mercado cancelan el encuadre; móvil 375 px: se ven «Mes» y «Todo».
- **Revisión de código (opus)**, aplicada:
  - `markFresh` pinta antes las velas de la puesta al día pendientes y se llama después de `snapshot` en `onFresh`: si no, «Último mes» se encuadraba con la última vela guardada.
  - Solo se reintentan los fallos `minute` y `network` (y los de Binance, sin `kind`); `plan`, `other`, `day`, `key`… terminan el encuadre sin gastar consultas.
  - Una sola regla de "principio de la historia": `isNoDataError` reconoce también el 404 «Data not found» y `fetchTdSeries` lo convierte en lista vacía (se quitó el `catch` aparte de `loadOlder`, que habría tomado cualquier 404 por el principio).
  - Si la fuente falla (`onError`) se cancela el encuadre pendiente.
  - En un móvil estrecho, si ni a 0,1 px caben todas las velas, «Todo» deja de esperar (cálculo con el ancho; **leer el rango no vale: lwc aplica `setVisibleLogicalRange` al pintar** y `getVisibleLogicalRange` devuelve el anterior hasta entonces).
- **Fallo encontrado al probar** (venía de antes, lo destapó «Todo»): `setHistory` pintaba (`setData`, que avisa ya del cambio de rango) antes de poner `needsInitialRange`; con el rango de «Todo» (desde la primera vela) se pedía una tanda antigua al pasar a 1D y el mes se veía en 2022. Ahora el estado se pone antes de pintar. Probado: Apple «Todo»→«Último mes» dos veces seguidas y BTC, bien y sin peticiones de más.
- **Sin decidir**: escala logarítmica en «Todo» (40 años aplastan los primeros). De momento la ayuda lo explica.
- Textos: ayuda «temporalidad», lección «El mismo precio, distintas lupas», tutorial (paso 4 y Novedades).

### 2026-12-09 · Dibujar techos y suelos (rama `feat/dibujar-lineas`)

- **Petición**: «que se pueda jugar con los gráficos… dibujar los techos o suelos, para tener un mejor control».
- **Ciclo**: investigación técnica (lwc 5.3: `createPriceLine`, primitivas, eventos) y de diseño (UX para principiantes) en paralelo, y crítica (Plan, opus). La crítica recortó la v1:
  - **Solo líneas horizontales.** Las de tendencia se dejan: anclar puntos por tiempo falla con huecos (noches/fines de semana en bolsa y divisas), los tiempos intradía del gráfico no son UTC y no hay histórico antes de las 1.500 velas.
  - **Sin arrastrar con el dedo**: lwc tiene sus propios eventos touch/mouse, cambiar `handleScroll` o `touch-action` a mitad de gesto no es fiable (iOS), y choca con el pellizco. En su lugar: tocar la línea → ▲/▼ o «Mover» + toque.
- **Qué hace**:
  - Botón **«Líneas»** en la barra del gráfico (icono propio). Modo de un solo uso: «Toca el gráfico a la altura del precio que quieras marcar» → pone la línea y la deja elegida.
  - **Imán** a máximo/mínimo/cierre de las 7 velas reales cercanas (en línea/área, solo cierre; con Heikin-Ashi, las velas reales): 16 px con el dedo, 8 con ratón.
  - Nombre **«Techo»/«Suelo»** según el precio actual, con histéresis (0,05 %) para que no parpadee; cambia solo al cruzarlo. «· aviso» si hay un aviso de precio en esa línea.
  - Barra de la línea elegida: «Suelo · 47.137,43 · 3,2 % por debajo del precio actual», ▲ ▼ (0,1 % del precio, mínimo un tick), «Mover», «Avísame aquí» / «Ver aviso», «Borrar» (con «Deshacer», que restaura la lista entera), ✕. Avisa si la línea está fuera de la vista. Se pone **arriba si la línea está en la mitad de abajo**, para no taparla; y por encima de los avisos flotantes.
  - Teclado (PC): Esc, Supr/Retroceso, ↑/↓, con la misma protección que los atajos de App (campos de texto, capas abiertas).
  - Primera línea: aviso único «Es tu marca, no una señal: el precio la atraviesa a menudo».
  - Glosario **«Techos y suelos»** (con el «?» de la barra); la pregunta es «¿Qué son los techos y suelos?».
  - En el móvil se oculta el botón «Lectura» de la barra (no cabía con «Líneas»); sigue «Ver lectura» en la franja de debajo.
- **Código**:
  - `src/core/drawings.ts` (puro, tests): `lineSide`, `snapPrice`, `nearestLine`, `nudgeStep`, `roundPrice`, `distancePct`, `validLines`.
  - `src/state/drawingsStore.ts`: `useDrawings` persistido (`cvt:drawings`, v1, `merge` que valida lo guardado; 10 por mercado, 200 en total) y `useDrawUi` (modo `place`/`move` y línea elegida, sin guardar).
  - `chartController.ts`: `setUserLines`, `setSnap`, `userLinePlace`, `onTap` (vía `subscribeClick`, solo panel 0); las líneas se vuelven a crear tras `createMain` (cambio de tipo) y se recolorean con el tema. Con el dedo, el toque que solo quita la cruz de la pulsación larga no cuenta (`pointerType === 'touch'`).
  - `src/features/drawings/DrawingLayer.tsx`: une el almacén con el gráfico y pinta las barras. Token de color `--draw` (neutro: no es «sube/baja»); la elegida en `--accent-2`.
  - Precio redondeado a los decimales del mercado solo cuando se conocen (`meta` de ese símbolo): si no, 1,08523 se quedaría en 1,09.
- **Probado en el navegador** (BTC, escritorio y 375 px): colocar con imán, elegir tocando, ▲, «Mover», «Avísame aquí» → «Ver aviso», borrar y deshacer, cambio de tipo de gráfico (línea, Heikin-Ashi, velas), otro mercado sin líneas, otra temporalidad con las mismas.
- **Revisión de código (opus)**, aplicada:
  - Teclas: Supr/flechas solo con el foco en el gráfico o en la página (`data-chart-scope`) y si nadie las ha usado ya (`defaultPrevented`); antes, ↓ en la lista de mercados cambiaba de mercado **y** movía la línea del anterior, y Supr en cualquier botón la borraba.
  - Guarda común de atajos `src/app/shortcuts.ts` (`shortcutsBlocked`, también en App): incluye el diálogo de Ajustes en escritorio.
  - `DrawingLayer` siempre montado (también sin clave) y con `active`: con el gráfico oculto o sin clave no hay barras, teclas ni modo a medias; «Líneas» ya no se queda pulsado.
  - La barra se recoloca al desplazar o ampliar (`onViewMoved`, una vez por fotograma), y arriba va en `top-14` para no tapar la leyenda.
  - «Deshacer» de un borrado devuelve solo esa línea. `migrate` en el persist para futuras versiones.
- **Trampa de pruebas**: con Vite, `import('/src/…')` desde la consola puede dar **otra copia** del módulo (tras una recarga en caliente lleva `?t=`): cambiar un store así no afecta a la app. Probar pulsando la interfaz.
- **Pendiente**: probar en un móvil real (toques, pulsación larga + toque), líneas de tendencia y arrastre (ver TRASPASO).

### 2026-12-09 · Lecciones para leer velas, paso 1 (rama `feat/lecciones-velas`)

Pedido: "no veo más clases o ejemplos de cómo interpretar las velas".

- **Investigación** (2 subagentes sonnet): contenido (formas más útiles, reglas de detección tipo TA-Lib, estudios de fiabilidad: Marshall, Young & Rose 2006 y otros no encontraron ventaja tras costes; Bulkowski ≈50–65 % de acierto) y diseño en la app.
- **Crítica (Plan/opus)**: partir en 3 PR (contenido / detección y práctica / ejemplo en el gráfico). Notas para los pasos siguientes:
  - **Detección**: guardar rango 0 y rango medio 0 (velas planas, FX quieto); pedir rango ≥ ~5 × tick; orden fijo doji → martillo/estrella → peonza → grande (se solapan); en cripto la envolvente salta sin parar (apertura ≈ cierre anterior): pedir cuerpo previo ≥ 0,3 × media y cuerpo envolvente ≥ 1,2 × el previo; la última vela de una sesión de bolsa es más corta; la tendencia previa con velas anteriores (i−1 frente a i−6), nunca la propia; en 1m/5m es casi azar (decirlo); en 1S la fecha necesita año.
  - **Práctica**: no pasar las velas por `liveMarket` (`onTail` salta en cada tick con 1001 velas); calcular formas en `updateSignals` solo cuando cambia `signalsKey` y guardar las últimas 60. Dibujar la vela real con `<Candle>` en la lección (no hace falta navegar al gráfico). Distractores incompatibles (para un doji, nunca «peonza»). Explicar con números.
  - **Ejemplo en el gráfico**: en móvil Ajustes es una pestaña y el gráfico está oculto (ancho 0): cerrar la lección + `goToTab({view:'chart'})` y un `pendingFocus` aplicado cuando haya ancho, como `needsInitialRange`; `cancelView()` antes; guardar tiempo UTC (no índice: el prepend lo desplaza) y marcador con `toChart(utc)`; recrear el plugin de marcadores en `setChartType`; **no** borrarlo al tocar (el alumno mantiene pulsado para leer la vela): borrarlo al cambiar de mercado/temporalidad, «Ahora» o ~20 s; con Heikin-Ashi/línea/área ofrecer «Cambiar a velas normales».
- **Hecho en este paso**:
  - `lessons.ts`: tipo `LessonGroup` ('basico' | 'velas'), `LESSON_GROUPS`, `lessonGroup()`. 4 lecciones nuevas: `cuerpo-mechas` «Cuerpo grande, cuerpo pequeño», `doji` «Doji: cuando nadie gana», `martillo-estrella` «Martillo y estrella fugaz» (hombre colgado solo se menciona), `patrones` «Dos y tres velas juntas» (envolvente, estrella de la mañana/tarde, «varios estudios no encontraron ventaja»). Sin «alcista/bajista»: «envolvente de subida».
  - `LessonArt.tsx`: ayudantes `Candle` (precios 0–100), `Row` y `Mark` (marco discontinuo + nombre, no solo color); dibujos `body-sizes`, `doji`, `doji-types`, `hammer`, `star`, `engulfing`, `morning-star` con `aria-label` que explica la forma; velas de contexto con opacidad 0,4.
  - `LessonSheet.tsx`: la lista va por grupos (`<h3>` «Lo básico · n de 6 hechas», «Leer velas · n de 4 hechas»), numeración por grupo; «Siguiente lección» prefiere el mismo grupo.
  - Glosario: `formas-vela`, `doji`, `martillo`, `envolvente` («Patrón envolvente») y sección «Formas de velas».
  - Tests: sin «alcista/bajista/giro seguro/confirma/señal de compra» en las de velas; grupos válidos; `whatIs` de los términos nuevos.
- **Revisión (opus)**, corregido: los textos decían «los compradores tomaron el mando», que contradice la lección de volumen (en cada operación hay un comprador y un vendedor) → «el empuje hacia arriba»; la pregunta del martillo llamaba «martillo» a la forma en lateral → «una vela con forma de martillo»; títulos de grupo `<h4>` (van dentro de la sección «Aprende», que es `<h3>`); etiquetas a y=106 (se cortaban las letras con rabito); «Saber más» de las lecciones de velas → `formas-vela`; `default` con `never` en `LessonArt`; envolvente pegada a la caída; tests de que no hablan de compradores/vendedores y de que el glosario nuevo no suena a señal.
- 419 tests; build OK. Navegador a 375 px: lista por grupos, los 7 dibujos (se corrigieron etiquetas que se pisaban en «cuerpo grande / peonza» y el nombre sobre el borde del marco), pregunta y «Siguiente lección: Doji».
- Visto de paso (no es nuevo): Escape solo cierra una lección si el foco está dentro de ella.

### 2026-12-09 · Lecciones para leer velas, paso 2: práctica con formas reales (rama `feat/practica-formas-velas`)

- **`src/core/candleShapes.ts`** (puro, con tests): `classify(cs, i, opts)`, `findShapes` (últimas 60 velas), `bodySize`. Umbrales en `S`:
  - todo relativo a las 14 velas anteriores; tendencia previa = cierre i−1 frente a i−6, ±1,5 recorridos medios;
  - orden fijo: envolvente (necesita caída/subida antes, cuerpo previo ≥ 0,3 × medio, cuerpo ≥ 1,2 × previo, tapa el cuerpo) → doji (cuerpo ≤ 10 % del recorrido y recorrido ≥ 0,5 × medio) → martillo/colgado y estrella/invertido (cuerpo ≤ 33 %, mecha ≥ 2 × cuerpo, la otra ≤ 10 %; sin caída/subida previa no tiene nombre) → peonza → grande (cuerpo ≥ 1,5 × medio y ≥ 60 % del recorrido);
  - no se leen: recorrido 0, recorrido medio 0, recorrido < 0,3 × medio, < 5 ticks (`minMove`), velas recortadas de bolsa (`durationOf` < 90 % de la nominal).
- **`signals.ts`**: `SignalReport.shapes` (findShapes) y `recent` (últimas 81 velas cerradas). `readSignals` recibe `minMove` (ChartView lo pasa desde `meta`). Se calcula solo cuando cambia `signalsKey` (cierre de vela), no por tick.
- **`practice.ts`**: práctica para `cuerpo-mechas` (última vela cerrada: grande / normal / pequeño con los cortes 1,5 y 0,5), `doji`, `martillo-estrella` (opciones Martillo / Estrella fugaz / Hombre colgado o Martillo invertido: prueba el contexto) y `patrones` (envolvente de subida / de bajada / dos doji). Explicación con números (cuerpo en % del recorrido frente a la media, veces el cuerpo medio). En 1m/5m añade «estas formas salen a montones y casi nunca significan nada». Sin esa forma en las últimas 60 velas: no hay práctica (no sale el botón).
- **`CandleStrip`** (`LessonArt.tsx`): dibuja hasta 8 velas reales escaladas, las de antes tenues, la(s) de la pregunta enmarcadas («esta» / «estas dos»).
- Navegador (BTC 1h): 22 formas en 60 velas (dojis, envolventes, peonzas, grandes; ningún martillo, porque exige caída previa). La práctica del doji dibuja las velas y explica «cuerpo 2 % del recorrido; media de las 14 anteriores 47 %».
- Trampa vista: el servidor de Vite no se enteró de la segunda escritura seguida de `practice.ts` (dos `write` del mismo script de Python) y servía la versión intermedia. Solución: `touch` del archivo.
- **Revisión (opus)**, corregido: la práctica de cuerpo redondeaba a 1 decimal («1,5 veces» siendo 1,46 = normal) → 2 decimales y «pequeño hasta 0,5»; `bodySize` pasa el mismo filtro que `classify` (plana, pocos ticks, vela recortada de bolsa) y va precalculado en `SignalReport.lastBody`; la primera vela de una envolvente tampoco puede ser recortada; con acciones/divisas `onMeta` vuelve a calcular la lectura (el tick llega después de la historia); «tapa entera» → «su cuerpo tapa entero el cuerpo»; si el doji cubre el cuerpo de la anterior, el distractor pasa a «Martillo».
- 435 tests; build OK.

### 2026-12-09 · Lecciones para leer velas, paso 3: «Verla en el gráfico» (rama `feat/ejemplo-en-grafico`)

- **`chartController.ts`**: `focusCandle(utc, label)` → `cancelView()` (un «Todo» a medias volvería a encuadrar), guarda `focus {time, label, pending}` (tiempo UTC, no índice) y `applyFocus()` cuando hay velas y ancho (también desde el ResizeObserver y al final de `applyInitialRange`). Encuadra 24 velas antes y 8 después (sin pasar de n+2) y pone una flecha con `createSeriesMarkers` en `this.times[i]` (tiempo del gráfico). La marca se quita a los 30 s, en `reset()` (otro mercado/temporalidad) y en `destroy`; NO al tocar el gráfico. Se vuelve a poner tras `setChartType` (se hace `detach` antes de quitar la serie) y en `refreshTheme`.
- **Práctica**: `Practice.focus {time, label}` en las 4 de «Leer velas» (etiqueta: «Doji», «Martillo», «Envolvente de subida»…). El botón **«📍 Verla en el gráfico»** sale solo después de responder (la etiqueta daría la respuesta). Con Heikin-Ashi, línea o área dice «(con velas normales)» y cambia el tipo de gráfico.
- **Navegación**: `closeOverlaysThen(fn)` (router): vuelve atrás sobre la capa de la lección y, si debajo había otra (Ajustes como diálogo), también sobre esa (`openOverlay` guarda `under`), y luego llama a `fn`. Si debajo no está el gráfico (pestaña Ajustes del móvil), `fn` hace `navigate(…, {replace: true})` como al tocar la pestaña Gráfico (conserva `fromMarkets`). Así «atrás» no reabre Ajustes ni deja entradas repetidas.
- Visto en el navegador: PC (envolvente de bajada marcada, Ajustes cerrado) y móvil 375 px (de la pestaña Ajustes a Gráfico con el doji marcado). En móvil el gráfico oculto conserva su ancho anterior (no es 0): se encuadra al momento y lwc mantiene el lado derecho al cambiar de ancho, así que la vela marcada sigue a la vista.
- **Revisión (opus)**, corregido: historial (antes se sustituía solo la entrada de arriba: «atrás» reabría Ajustes o no hacía nada) → `closeOverlaysThen`; un `setHistory` posterior (reconexión, copia guardada → red) llevaba el gráfico al presente y dejaba la marca fuera de la vista → vuelve a encuadrar la vela (o quita la marca si ya no está); encuadre con la vela entre las primeras (mismo número de velas); constantes `FOCUS_*` fuera del comentario de `ALL_MIN_SPACING`.
- 438 tests; build OK. Comprobado en PC: lección encima de Ajustes → «Verla en el gráfico» → estado de historial del gráfico, doji marcado.


### 2026-12-09 · Líneas inclinadas («de tendencia») (rama `feat/lineas-tendencia`)

- Investigación: 2 agentes (técnica lwc y uso para principiantes) + crítica (Plan/opus), que recortó el plan: sin interruptor «Prolongar» (siempre punteada a la derecha), sin ▲▼ por punto (→ «Mover inicio» / «Mover final» con un toque), sin «plana» (solo sube/baja), sin puntos en el futuro (el toque cae en la última vela real), y detectó que compartir el id de «elegida» entre las dos clases deseleccionaba la inclinada al momento.
- **`src/core/trendLines.ts`** (puro, tests): `TrendLine {id, a, b, createdAt}`, puntos `{t: inicio de vela en s UTC, price}`, a.t < b.t. `logicalOf(data, utc, step, extrapolate)`: índice lógico con decimales por búsqueda binaria en `data[].time` (UTC, **no** `this.times`, que va desplazado a hora local); la fracción dentro de la vela usa el paso de la temporalidad (un punto de 1h cae dentro de su vela de 1D) y nunca llega a la siguiente. Antes de la primera vela cargada: solo cripto (24/7) cuenta hacia atrás; en bolsa/divisas devuelve null (los huecos doblarían la recta) y la barra dice «empieza antes de las velas cargadas…». `priceAt`, `orderPoints` (misma vela → null), `distToSegment`, `validTrends`.
- **Store** (`drawingsStore.ts`) v2: `trends` por mercado, `trendHinted`; tope de 10 por mercado compartido con las horizontales (y 200 en total). `readSaved` (exportada, con tests) revisa lo guardado: lo de v1 se lee igual. `addTrend` (ordena los puntos; misma vela → `{same}`), `moveTrendPoint` (si cruza al otro extremo, se intercambian), `removeTrend`, `restoreTrends`; `clear` quita las dos clases. `useDrawUi`: `kind` ('h'|'trend'), `selected: {kind, id}`, `draft` (primer punto), `point` (extremo que se mueve).
- **Dibujo**: `src/chart/trendLinePrimitive.ts`, primitiva de serie (solo la importa `chartController`). El controlador calcula los píxeles en `updateAllViews` (`logicalToCoordinate` acepta índices fuera de los datos) y la primitiva pinta en espacio de bitmap: tramo continuo, prolongación punteada y tenue hasta el borde derecho, círculos en los extremos de la elegida, punto del primer toque. Sin `autoscaleInfo` (no aplasta las velas). Se vuelve a enganchar en `setChartType`; `refreshTheme` repinta. Tipos de `fancy-canvas` sacados de `IPrimitivePaneRenderer['draw']` (sin dependencia nueva).
- **Toque** (`onClick`): `ChartTap` trae `time` (vela real tocada, o la del imán) y `trendId`; gana la línea más cercana de las dos clases (distancia vertical a la horizontal, al segmento + prolongación a la inclinada).
- **UI** (`DrawingLayer.tsx`): barra de «Líneas» con «Horizontal | Inclinada», texto guía, «?» y ✕ en la primera fila (en 375 px cabe en dos filas); «Quitar punto» tras el primer toque. Barra de la elegida (`TrendBar`): «Línea que sube · ahora pasa por X · el precio va un 2,1 % por encima de ella», «Mover inicio», «Mover final», «Borrar» (con Deshacer). Supr borra; las flechas solo mueven horizontales. Glosario `linea-tendencia` (sección de dibujos).
- Navegador (BTC 1h, PC y 375 px): poner, mover el final (pasa de «baja» a «sube»), elegir/soltar, 1D y 15m, gráfico de línea. Visto: dos clics sintéticos muy seguidos → lwc ignora el segundo (en uso normal no pasa).
