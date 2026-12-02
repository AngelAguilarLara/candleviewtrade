# PR4b — Panel de estadísticas y watchlist sin conexión (investigación)

Resumen de los subagentes de investigación (2026-12-02). Lo marcado *(inferencia)* es criterio propio del investigador, no sacado de una fuente.

## UX

### Panel derecho de estadísticas 24 h (≥1200 px, 300–320 px, plegable)
Grupos con encabezado pequeño atenuado y separadores finos (sin tarjetas):
1. **Precio**: último precio grande, cambio 24 h absoluto y % con ▲/▼ y signo (no solo color).
2. **Rango 24 h**: mín y máx en los extremos de una barra fina con marcador de la posición actual (+ texto/aria con el %).
3. **Actividad**: volumen base y cotización (abreviado), nº de operaciones, precio medio ponderado y su diferencia con el actual.
4. **Vela actual**: cuenta atrás al cierre (mm:ss) y OHLCV; con la cruz sobre otra vela, muestra esa vela con su hora.
5. Cambio 7 d / 30 d al final (secundario; requiere velas diarias).

- Es una **ventana móvil de 24 h**, no el día UTC: decirlo ("últimas 24 h").
- `tabular-nums`, etiquetas a la izquierda 12–13 px atenuadas, valores a la derecha 13–14 px, filas de 28–32 px, decimales fijos por símbolo, ancho reservado para que nada salte. Sin destellos por tick.
- Plegado: botón con `aria-expanded`, atajo de teclado *(inferencia: `S`)* que no actúe con el foco en campos de texto, estado recordado. El gráfico ocupa el hueco sin perder el zoom.
- 768–1200 px: oculto; acceso con un botón "Estadísticas" que abre una hoja.
- Móvil: tira compacta bajo la cabecera o botón → hoja inferior "Estadísticas" con los mismos grupos. Sin cuarta pestaña.

### Datos sin conexión / desactualizados
- Mostrar la **hora del dato** ("datos de 14:32", "ayer 23:58"), no solo "desactualizado".
- Indicador global (ya existe la píldora de estado) + por fila: precio y % atenuados manteniendo contraste ≥ 4,5:1, % en gris con signo y flecha (sin verde/rojo saturado, que parecería un movimiento real), icono/hora en la fila y `aria-label` con "guardado a las HH:MM".
- "En vivo" debe salir del último mensaje recibido, no de `navigator.onLine`. Cuenta atrás de vela a "—" sin conexión.
- Al reconectar: sin destello de color en el primer valor nuevo (el salto desde el guardado no es un movimiento real); quitar la atenuación con una transición corta (sin ella con `prefers-reduced-motion`).

### Errores a evitar
Falso "en vivo", layout que salta (anchos sin reservar, banner que empuja), parpadeo en cada tick, color como único canal, mezclar ventanas (24 h móvil vs día UTC) o calcular el % distinto en lista y panel, avisos apilados.

Fuentes: [Binance Spot – market data](https://developers.binance.com/legacy-docs/binance-spot-api-docs/rest-api/market-data-endpoints), [web.dev – offline UX](https://web.dev/articles/offline-ux-design-guidelines), [Open Health Stack – offline/sync](https://developers.google.com/open-health-stack/design/offline-sync-guideline), [Material 3 – bottom sheets](https://m3.material.io/components/bottom-sheets/overview).

## Datos

### Ticker 24 h
- REST `/api/v3/ticker/24hr`: peso 2 con `symbol`; con `symbols`, 2 (1–20), 40 (21–100), 80 (≥101). **FULL** (por defecto): priceChange, priceChangePercent, **weightedAvgPrice**, prevClosePrice, lastPrice, lastQty, bid/ask, open/high/low, **volume** (base), quoteVolume, open/closeTime, **count**. **MINI**: open/high/low/last, volume, quoteVolume, open/closeTime, count (sin weightedAvgPrice ni bid/ask). Mismo peso.
- WS `<sym>@ticker` (1 s): p, P, **w**, x, c, Q, b, B, a, A, o, h, l, **v**, q, O, C, F, L, **n**. `@miniTicker` (1 s): c, o, h, l, **v**, q. `@bookTicker` es demasiado ruidoso para un panel. `@avgPrice` = media de 5 min (no es el VWAP 24 h) y no existe en Binance.US.
- Para el panel basta `@ticker` **solo del símbolo abierto** (≈250–400 B/s frente a 150–200 B/s, *estimación*); la watchlist sigue con `@miniTicker`.

### Ventanas fijas
- `GET /api/v3/ticker?symbol=&windowSize=7d`: sin clave, peso 4 por símbolo (2 en Binance.US), `windowSize` de 1m–59m, 1h–23h, 1d–7d (rango completo confirmado en la doc de Binance.US). Sirve para el **cambio de 7 d**; para 30 d haría falta klines 1d (`limit=31`, peso 2).

### Hosts
- `data-api.binance.vision`: REST de datos públicos (klines, ticker, ticker/24hr, avgPrice…); su WS es `wss://data-stream.binance.vision`.
- `api.binance.us`: los mismos endpoints (24hr con MINI y `symbols`, `/ticker` con windowSize, klines). Límite 1200 de peso/min. Sin `@avgPrice`. Catálogo mucho menor.

### Watchlist sin conexión
- Estado en memoria y **volcado agrupado** a IndexedDB: como mucho cada 15–30 s y solo si cambió, en `visibilitychange` → `hidden` (el punto fiable en móvil) y en `pagehide` como refuerzo; nunca `unload`/`beforeunload`.
- Registro por favorito: último ticker + sparkline (24 cierres 1 h) + `savedAt`; versión del formato.
- Marcar como guardado mientras no haya dato en vivo, con su hora; sustituir en cuanto llegue el primer tick. Caducidad *(criterio)*: mostrar hasta 7 días con aviso; purgar lo que no sea favorito.
- IndexedDB es "best-effort" (Safari borra a los 7 días sin uso con la prevención de rastreo): es una caché reconstruible.

Fuentes: [Binance Spot REST](https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints), [Binance WS streams](https://developers.binance.com/docs/binance-spot-api-docs/web-socket-streams), [solo datos de mercado (vision)](https://raw.githubusercontent.com/binance/binance-spot-api-docs/master/faqs/market_data_only.md), [Binance.US REST](https://raw.githubusercontent.com/binance-us/binance-us-api-docs/master/rest-api.md), [Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api), [MDN – cuotas y desalojo](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).
