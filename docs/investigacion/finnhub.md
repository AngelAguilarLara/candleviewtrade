# Investigación PR5b: Finnhub (plan gratuito) para "precio al segundo"

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-02). Leyenda: **[V]** verificado en el spec oficial (`finnhub.io/static/swagger.json`) o con una prueba propia (curl); **[S]** solo fuentes secundarias; **[?]** sin verificar.

## WebSocket `wss://ws.finnhub.io?token=…`
- **Cobertura** [V]: operaciones en tiempo real de acciones de EE. UU., divisas y cripto.
- **Una clave = una conexión a la vez** [V].
- **Operaciones** [V]: `{type:'trade', data:[{s, p, t(ms), v, c[]}]}`. Puede haber varias por mensaje. En divisas/cripto sin operaciones, llega con `v = 0` (solo precio).
- **Mensajes de control** [S]: suscripción `{"type":"subscribe","symbol":"AAPL"}` (y `unsubscribe`), `{"type":"ping"}` y `{"type":"error","msg":…}`.
- **Clave inválida** [V]: la conexión responde **401** (`{"error":"Invalid API key."}`). El navegador no ve el código: solo un cierre (1006).
- **Límite de 50 símbolos en el plan gratis** [S]: fuentes secundarias, con contradicciones.
- **Segunda conexión con la misma clave** [?]: comportamiento desconocido. Mitigación: coordinar entre pestañas con Web Locks.
- **Fuera de horario** [S]: no hay operaciones.
- **ETF, pre/post-market y retraso en el plan gratis** [?]: sin verificar.
- **Símbolos de divisas** [?]: `OANDA:EUR_USD`. FXCM, Forex.com y FHFX no tienen stream [V].

## REST
- **Autenticación** [V]: `?token=` o la cabecera `X-Finnhub-Token`. Por CORS [V, curl], en el navegador **solo sirve `?token=`**: la cabecera no está permitida en el preflight. Origen permitido: `*`.
- **Límites**: 429 al pasarse y 30 llamadas/s [V]; 60 llamadas/min en el plan gratis [S].
- **`/quote`** [V, gratis]: `c d dp h l o pc` (+`t`). Sirve para validar la clave.
- **`/stock/candle`, `/forex/candle`, `/forex/rates`, `/crypto/candle`**: **premium** [V]. No hay histórico gratis: el histórico sigue en Twelve Data.

## Términos [V]
- Uso personal; prohibido redistribuir o compartir el acceso sin permiso escrito.
- Encaja que **cada usuario use su propia clave**. Una clave compartida o incluida en la app, no.
- No exigen atribución, pero se pone por cortesía: "Datos: … · Finnhub".

## Seguridad
- La clave va en la URL, así que no puede aparecer nunca en registros, errores, telemetría ni en la caché del service worker.
- Se guarda solo en `localStorage`.

## Velas a partir de operaciones (recomendación)
- Cada operación va a la vela de su hora `t` (no la del reloj), alineada como el histórico (bolsa: 9:30 NY).
- `p` actualiza máximo, mínimo y cierre; `v` se suma al volumen. Con `v = 0` no se suma volumen.
- Al cerrar la vela, manda la de Twelve Data: su volumen es el oficial.
- Condiciones `c` (operaciones fuera de hora, *odd lots*…) [?]: la tabla de códigos no se ha leído.
- **"Callado" frente a "desconectado"**:
  - Con `ping` pero sin operaciones: está callado, lo que es normal en un valor poco líquido o fuera de horario.
  - Sin `ping` ni datos durante más de 30–60 s con el mercado abierto: reconectar.
- **Entre pestañas**: una sola mantiene el WebSocket (Web Locks); las demás, "cada minuto" o con reenvío por BroadcastChannel.

Fuentes: finnhub.io/static/swagger.json, finnhub.io/terms-of-service, GitHub finnhubio/Finnhub-API#546 y #11, edgrapi.com/blog/finnhub-api, docs.rs crate finnhub (ejemplo websocket).
