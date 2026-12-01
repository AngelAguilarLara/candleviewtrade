# Registro de progreso — CandleViewTrade

> Documento vivo para traspasos de sesión. Se actualiza **durante** el trabajo. Lo más reciente arriba en "Estado actual"; el historial abajo en orden cronológico.

## Estado actual

- **Fase**: PR1 y PR2 "Mercados" **fusionadas en `main`**. Siguiente: PR3 "Potencia del gráfico".
- **Flujo de ramas**: rama `feat/...` por PR → `gh pr create --body-file` (en PowerShell 5.1 `--body` rompe las comillas) → `gh pr merge N --squash --delete-branch` → `git checkout main; git pull`.
- **Plan**: `docs/PLAN.md` (5 PRs). PR1 ✅ · PR2 ✅ Mercados · PR3 Potencia del gráfico · PR4 PWA y resiliencia · PR5 Acciones y forex.
- **Bloqueos**: ninguno. **Pregunta pendiente al usuario**: hosting HTTPS para probar en el móvil fuera de casa (GitHub Pages con repo privado requiere plan de pago; Cloudflare Pages / Vercel requieren cuenta). Mientras, `npm run dev` + IP local del PC desde el móvil en la misma wifi.

## Siguientes pasos

1. PR3 – Potencia del gráfico (ver `docs/PLAN.md`): indicadores SMA/EMA/BB/RSI/MACD, tipos de gráfico (línea/área/Heikin-Ashi/velas huecas), tema claro forzable y presets daltónicos, pestaña **Ajustes** (incluye "Acerca de" con el aviso de TradingView), y el **panel derecho de estadísticas 24 h** en escritorio ≥1200 px (recortado de PR2).
2. Antes de PR3: subagentes de investigación (indicadores/UX de ajustes) + crítico `Plan` (opus).
3. Pendientes menores de PR2: tras un corte largo (`fillGap` con recarga completa) se pierde el histórico ya cargado hacia atrás (ahora solo se corrige el botón "Ahora"); favorito por teclado dentro de la búsqueda (hoy: estrella de la cabecera, tabulable, o F en la watchlist).
4. Probar gestos en un móvil real; decidir hosting HTTPS (pregunta pendiente al usuario).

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
