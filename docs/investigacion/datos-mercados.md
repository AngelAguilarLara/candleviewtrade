# Investigación de datos — Binance para PR2

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-01), basado en la documentación oficial y en pruebas reales con curl.

## exchangeInfo (catálogo de símbolos)
- **Peso**: 20.
- **Tamaño del listado completo**: **2,62 MB sin comprimir (~54 KB gzip)**. Los filtros `permissions=SPOT&symbolStatus=TRADING` apenas lo reducen.
- **Por símbolo**: con `symbol=X` son 5,4 KB. `permissions`/`symbolStatus` no se combinan con `symbol(s)`.
- **binance.vision**: devuelve lo mismo, pero su peso se cuenta aparte.
- **binance.us**: listado distinto y ~5 veces menor. La caché tiene que ser por host.

## Streams WS
- **`!miniTicker@arr`**: un mensaje cada 1 s con todos los símbolos que cambiaron (cientos, ~150 B cada uno). Para 7–30 símbolos es **mejor `<sym>@miniTicker` individuales**.
- **Límites**: 1024 streams por conexión y **5 mensajes entrantes/s** (SUBSCRIBE, pong…; si se superan, desconexión y posible bloqueo). La conexión dura 24 h; ping cada 20 s.

## REST
- **`ticker/24hr`**: con `symbols=[..]` y `type=MINI`, el peso es 2 hasta 20 símbolos, 40 hasta 100 y 80 sin símbolo (todo el mercado).
- **`klines` 1h×24** (sparkline): peso 2, ~4,3 KB. `uiKlines` es equivalente.
- **Límite**: **6000 de peso/min por IP**. Al pasarlo da 429 con `Retry-After`; si se insiste, 418 (bloqueo de 2 min a 3 días).
- **Histórico atrás**: `klines?endTime=<primera.openTime-1>&limit=1000`. `[]` (o menos que `limit`) = fin del histórico.

## lightweight-charts: histórico infinito
- Ejemplo oficial "Infinite history": `subscribeVisibleLogicalRangeChange` y, si `barsInLogicalRange(range).barsBefore` es bajo, cargar más y hacer `setData(antiguas + actuales)`.
- **Posición**: al anteponer N barras, lwc mantiene el `rightOffset`, de modo que la vista anclada a la derecha se queda en el mismo tiempo. Esto es una inferencia leyendo el código: hay que comprobarlo y, si salta, aplicar `setVisibleLogicalRange(from+N, to+N)`.

Fuentes: developers.binance.com (general-endpoints, market-data-endpoints, limits, web-socket-streams); tradingview.github.io/lightweight-charts (infinite-history, time-scale); código fuente de lwc (chart-model.ts, time-scale.ts).
