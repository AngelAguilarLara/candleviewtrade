# Plan revisado tras el debate crítico (2026-12-01)

Fuente: agente crítico `Plan` (opus) sobre los tres informes de `docs/investigacion/`.

## Cambios respecto a la propuesta inicial
- **Sin capa de gestos propia**: lightweight-charts (lwc) ya hace arrastre con inercia, pellizco, escala por eje y cruz por pulsación larga (`trackingMode`). Solo configuramos lwc + `overscroll-behavior: none` en html/body + gráfico en contenedor que nunca hace scroll.
- **Doble toque → botón flotante "Ahora"**: visible cuando `scrollPosition() < 0`, llama a `timeScale().scrollToRealTime()`.
- **Más inmediatez**: además del stream `@kline_X`, `@aggTrade` del símbolo activo fusionado en la vela actual y aplicado una vez por `requestAnimationFrame`. Watchlist: un único stream `!miniTicker@arr`.
- **Respaldo Binance por sondeo**: no se puede detectar el 451 (error CORS opaco). Probar hosts en orden con timeout de 3 s, guardar el ganador 24 h en localStorage y mostrar "Fuente: …".
- **Histórico hacia atrás** con `subscribeVisibleLogicalRangeChange` + `endTime` (páginas de 1000).
- **Twelve Data solo para histórico y búsqueda** (800 créditos/día se agotan en ~2 h de sondeo). Tiempo real de acciones vía **Finnhub WS** + agregador. Solo con clave de Twelve Data: `/quote` cada 60 s etiquetado "Retrasado ~1 min".
- **Aviso NOTICE de TradingView** en una pantalla "Acerca de" además de `attributionLogo`.
- **Tokens CSS (hex) como única fuente de verdad**, mapeados a Tailwind con `@theme`; `chart/theme.ts` los lee con `getComputedStyle` y aplica a lwc al cambiar de tema.
- **TypeScript ~5.9** (no 7).
- **Precios en vivo fuera de React**: store externo `livePrice.ts` actualizado por rAF y leído con `useSyncExternalStore`.
- **iOS**: vigilante de inactividad (15 s sin mensajes → reconectar), en `visibilitychange`/`pageshow` recargar las últimas ~300 velas por REST y fusionar. Reconexión con backoff + jitter.

## UX añadida
- Arranque sin configuración en **BTC/USDT 15m**. Watchlist por defecto: BTC, ETH, SOL, BNB, XRP, DOGE, PEPE.
- Sin pedir clave hasta tocar "Acciones": tarjeta amable "Conecta Twelve Data gratis".
- Velas esqueleto al cargar; en visitas repetidas pintar las últimas 300 velas en caché y revalidar. JS inicial < 150 KB gzip.
- Formato **es-ES** con `Intl.NumberFormat` ("67.432,10", "1,2 M"). Precisión desde `tickSize` de Binance. Precios diminutos compactos "0,0₄1234".
- Zona horaria del dispositivo con `Intl.DateTimeFormat('es-ES')`; velas diarias sin desplazar; opción "Mostrar en UTC".
- Deslizar el símbolo de la cabecera para pasar por la watchlist.

## PRs
1. **PR1 – BTC en vivo**: scaffold (Vite, React, TS, Tailwind con tokens, ESLint, Vitest); `BinanceProvider` (histórico REST, WS kline + aggTrade, sondeo de hosts, reconexión básica); gráfico oscuro a pantalla completa con cruz y botón "Ahora"; cabecera con precio, cambio y punto de estado; chips de temporalidad; formato es-ES y zona horaria. Tests: parseo de klines, fusión de velas, formatos, orden de respaldo.
2. **PR2 – Mercados**: búsqueda sobre `exchangeInfo` en caché, favoritos/recientes, watchlist con `miniTicker` y sparklines en canvas, persistencia, enlaces profundos (`#/chart/BINANCE:BTCUSDT?tf=1h`), pestañas móviles / 3 paneles escritorio, histórico al desplazar atrás.
3. **PR3 – Potencia del gráfico**: panel de volumen, SMA/EMA/Bollinger/RSI/MACD (incrementales, con tests), tipos línea/área/Heikin-Ashi/velas huecas, tema claro y presets daltónicos, Ajustes, "Acerca de" con NOTICE.
4. **PR4 – PWA y resiliencia**: vite-plugin-pwa con iconos, caché IndexedDB, banner offline, vigilante, relleno de huecos, backoff con jitter (tests con temporizadores falsos).
5. **PR5 – Acciones y forex**: almacenamiento de claves, Twelve Data (histórico/búsqueda), Finnhub WS + agregador, `/quote` 60 s, token bucket y contador diario, estado de mercado.

## Estructura de `src/`
```
src/
  main.tsx, App.tsx
  app/        shells (MobileShell, DesktopShell), urlState.ts, breakpoints.ts
  core/       types.ts, time.ts, format/{price,volume,date}.ts
  data/       provider.ts, registry.ts, aggregator.ts, socket/ReconnectingSocket.ts,
              cache/idb.ts, ratelimit.ts, binance/{rest,ws,hosts,mapping}.ts, twelvedata/, finnhub/
  chart/      ChartView.tsx, chartController.ts, theme.ts, types/heikinAshi.ts, indicators/
  state/      appStore.ts (zustand + persist), livePrice.ts
  features/   header/, timeframes/, search/, watchlist/, settings/, about/
  ui/         Sheet, Chip, IconButton, StatusDot, Skeleton
  styles/     tokens.css, app.css
```
Fronteras: `data/` e `indicators/` nunca importan React; solo `chartController` toca lwc; los componentes usan hooks (`useCandles`, `useLivePrice`).

## Riesgos principales
1. Cuota de Twelve Data → solo histórico, Finnhub para vivo, etiqueta "Retrasado".
2. Bloqueo geográfico / CORS opaco de Binance → sondeo con timeout, ganador en caché, fuente visible.
3. WS que muere en silencio (iOS, cortes de 24 h) → vigilante, relleno por REST, backoff+jitter.
4. Conflictos de gestos → solo lwc, `overscroll-behavior: none`, gráfico fijo. Probar en móviles reales.
5. Sin hosting HTTPS para el móvil → **preguntar al usuario** (GitHub Pages en repo privado requiere plan de pago; Cloudflare/Vercel requieren cuenta). Mientras, `vite --host` en la red local.
