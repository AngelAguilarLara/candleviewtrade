# Registro de progreso — CandleViewTrade

> Documento vivo para traspasos de sesión. Se actualiza **durante** el trabajo. Lo más reciente arriba en "Estado actual"; el historial abajo en orden cronológico.

## Estado actual

- **Fase**: PR1 "BTC en vivo" construida y verificada (tests, build, navegador móvil/escritorio). Revisión de código por agente en curso; después PR y fusión.
- **Plan**: `docs/PLAN.md` (5 PRs). PR1 ✅ construida · PR2 Mercados · PR3 Potencia del gráfico · PR4 PWA y resiliencia · PR5 Acciones y forex.
- **Bloqueos**: ninguno. **Pregunta pendiente al usuario**: hosting HTTPS para probar en el móvil fuera de casa (GitHub Pages con repo privado requiere plan de pago; Cloudflare Pages / Vercel requieren cuenta). Mientras, `npm run dev` + IP local del PC desde el móvil en la misma wifi.

## Siguientes pasos

1. Aplicar lo que encuentre la revisión, abrir PR1 y fusionar a `main`.
2. PR2 – Mercados: búsqueda de símbolos (exchangeInfo en caché), favoritos/recientes, watchlist con `!miniTicker@arr` y sparklines, enlaces profundos, pestañas móvil / 3 paneles escritorio, histórico al desplazar atrás (`subscribeVisibleLogicalRangeChange` + `endTime`).
3. Antes de PR2: lanzar subagentes (investigación UX de búsqueda/watchlist + crítico `Plan`).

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
