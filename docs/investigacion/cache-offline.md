# Investigación PR4: caché offline de velas

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-01). Las cifras marcadas "est." son estimaciones del agente, no mediciones.

## Librería y modelo de datos
- **`idb` 8.0.4** (~1,2 kB). Da acceso a `blocked`, `blocking` y `terminated` para gestionar varias pestañas. idb-keyval 6.3.0 es demasiado limitada para esto.
- **Un registro por serie**, con clave `BINANCE:BTCUSDT:1h`.
  - Almacén `series`: `{key, candles, savedAt, lastAccess}`.
  - Almacén `meta`: catálogo, sparklines y último ticker.
  - Un solo `put` o `get` por serie (est. 5–30 ms con 5000 velas en móvil).
  - Usar Float64Array solo si las mediciones lo piden: 5000 velas ≈ 0,5 MB.
- **Escritura con debounce** (5–10 s o al cargar el histórico), nunca en cada tick.

## Cuotas y expulsión
- La cuota no es problema: Chrome hasta el 60 % del disco; Firefox el 10 % del disco o 10 GiB.
- El riesgo es la **expulsión**:
  - Afecta a todo el origen a la vez, así que la caché debe poder perderse sin problema y nunca ser la fuente de verdad.
  - En Safari, una pestaña normal pierde los datos tras 7 días sin interacción. Una PWA instalada está exenta.
- `navigator.storage.persist()`: llamarlo tras la primera interacción del usuario. Si se deniega, no pasa nada.
- **LRU**: máximo 40 series (~20 MB), según `lastAccess`. Ante `QuotaExceededError`, borrar la mitad más antigua y reintentar una vez.

## Errores y concurrencia
- La capa de caché **nunca lanza**: devuelve `null` o `false`.
- Si no hay IndexedDB o falla `openDB`, la caché queda desactivada y la app sigue funcionando.
- Varias pestañas:
  - `blocking`: cerrar la conexión.
  - `terminated`: reabrir de forma perezosa.
  - Escrituras de la misma serie: gana la última, lo cual es aceptable.
- Migración de esquema: borrar y recrear los almacenes.

## Qué más cachear
- Catálogo de símbolos: pasarlo de localStorage (síncrono, 5 MiB compartidos) a IndexedDB, migrando la clave antigua.
- Sparklines y último ticker, guardando `savedAt`.

## UX sin conexión
- `navigator.onLine === false` es fiable; `true` no garantiza conexión. Hay que combinarlo con fallos reales de REST o WebSocket.
- Flujo stale-while-revalidate:
  1. Pintar lo guardado con "datos de HH:MM".
  2. Pedir a la red en paralelo.
  3. Al recibir, fusionar y guardar.
  4. Descartar la respuesta si el usuario cambió de símbolo entretanto.
- Banner: "Sin conexión · mostrando datos de las 14:32", con `role="status"`. Reintento con backoff 2→30 s e inmediato al recibir el evento `online`.
- Sin nada guardado: "Sin conexión y sin datos guardados para BTC/USDT 1h" + Reintentar.
- El service worker cachea solo la shell de la app; las velas van en IndexedDB.

## Tests
- **fake-indexeddb 6.2.8**: `import 'fake-indexeddb/auto'`, con un `new IDBFactory()` por test.
- Casos:
  - ida y vuelta (guardar y leer);
  - LRU;
  - `QuotaExceededError` simulado;
  - IndexedDB ausente (`vi.stubGlobal`).

Fuentes: MDN (Storage quotas and eviction criteria, navigator.onLine), github.com/jakearchibald/idb, github.com/dumbmatter/fakeIndexedDB, npm.
