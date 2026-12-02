# PR5 — Acciones y forex (investigación)

Resumen de los subagentes de investigación (2026-12-02).

## UX

> El investigador de UX no verificó las páginas en vivo: sus cifras de proveedores se contrastan con la sección "Proveedores".

### Alta de la clave
- **Contextual**, nunca un muro al arrancar: la tarjeta "Conecta tu cuenta gratuita" sale al buscar o abrir una acción. Cripto sigue igual sin clave.
- Tarjeta: una frase de valor + "Conectar" / "Ahora no". **3 pasos**: crear cuenta (enlace externo en otra pestaña), copiar la clave del panel, pegarla aquí.
- Campo `type=password`, `autocomplete=off`, `spellcheck=false`, botón Mostrar/Ocultar con `aria-pressed`, `trim()` al pegar.
- **"Probar clave"** con una petición mínima y estados claros: "Probando…", "Clave válida", o la causa y qué hacer (clave no válida, límite alcanzado, sin conexión). Guardar tras el éxito.
- Aviso fijo: la clave se guarda **solo en este dispositivo** y las peticiones salen directamente del navegador al proveedor; en un equipo compartido otros podrían verla.
- Ajustes › **"Datos de mercado"**: por proveedor, clave enmascarada (••••a3f9), estado, Probar / Cambiar / Borrar (con deshacer), cuota del día, enlace al panel del proveedor. El mismo componente en la tarjeta contextual.

### Búsqueda multi-activo
- Una caja + chips: Todo · Cripto · Acciones · ETF · Forex · Índices · Materias primas (`role=tablist`, desplazable en móvil); recordar el último filtro.
- Fila: símbolo + nombre + insignias de tipo, bolsa y divisa (la bolsa siempre, para desambiguar).
- Lo que no entra en el plan gratis se **muestra atenuado** con el motivo al tocar (nunca un error genérico ni ocultarlo).
- Debounce 300 ms; la búsqueda de bolsa no debe gastar cuota si se puede evitar; cripto sigue siendo local.

### Estado del mercado y frescura
- Píldora junto al símbolo, con icono + texto: **En vivo** (solo WS) · **Retrasado / actualizado hace 1 min** (sondeo; edad según la hora del proveedor) · **Mercado cerrado · abre lun 15:30** (hora local, con la hora de la bolsa en el tooltip) · error.
- Gráfico: sin velas inventadas en horas cerradas (lightweight-charts ya usa escala por índice, sin huecos). Último cierre en gris con el mercado cerrado.
- **Cuota**: "Quedan 640 de 800 peticiones hoy"; aviso al 80 % y al 100 %. Al agotarse: congelar con "Pausado · límite alcanzado, se reanuda…", prioridad al activo abierto, sondear solo lo visible y con el mercado abierto. Cripto sigue en vivo.

### Errores a evitar
Parpadeos o "en vivo" en datos por sondeo; mezclar frescuras en la watchlist sin indicarlo; bloquear la app sin clave; ocultar en silencio lo no disponible; errores genéricos; la clave en la URL o en logs; gastar cuota con la pestaña oculta; omitir divisa y bolsa; no avisar de que no es asesoramiento financiero.

Fuentes: [Twelve Data – precios](https://twelvedata.com/pricing), [Twelve Data – docs](https://twelvedata.com/docs), [Finnhub – precios](https://finnhub.io/pricing), [NN/g – visibilidad del estado](https://www.nngroup.com/articles/visibility-system-status/), [NN/g – mensajes de error](https://www.nngroup.com/articles/error-message-guidelines/), [Baymard – autocompletado](https://baymard.com/blog/autocomplete-design), [web.dev – formularios](https://web.dev/articles/sign-in-form-best-practices).

## Proveedores

### Comprobado con peticiones reales (2026-12-02, `curl` con `Origin: http://localhost:5173`)
- **Twelve Data**: CORS `Access-Control-Allow-Origin: *` (también en errores y en el preflight). Los errores llevan el **código HTTP real** (401 con clave mala) y cuerpo `{"code","message","status":"error"}`. **No hay cabeceras de créditos** en la respuesta → la cuota se cuenta en local.
- `/time_series?...&timezone=UTC`: `meta` (symbol, currency, exchange, mic_code, type…) + `values[]` con `datetime` "YYYY-MM-DD HH:mm:ss" en UTC, strings, **la más reciente primero**. Acciones con `volume`; **forex sin `volume`**.
- `/symbol_search` **funciona sin clave** (no gasta cuota): `data[]{symbol, instrument_name, exchange, mic_code, exchange_timezone, instrument_type, country, currency}`.
- Listado completo `/stocks?country=United States`: 5,6 MB → no descargarlo; usar `symbol_search`.
- **Finnhub**: CORS `*` (401 JSON sin token).

### Twelve Data, plan Basic (gratis)
- 8 créditos/min y 800/día (reinicio a medianoche UTC). `/time_series`, `/quote`, `/price` = 1 crédito por símbolo. `outputsize` 1–5000 (1 crédito sea cual sea el tamaño). Paginar hacia atrás con `end_date` = vela más antigua (quitar el duplicado del borde).
- Intervalos: 1min, 5min, 15min, 30min, 45min, 1h, 2h, 4h, 8h, 1day, 1week, 1month.
- Cobertura gratis: acciones y ETF de EE. UU., forex y cripto. **Materias primas (XAU/USD) e índices probablemente no** (usar ETF como `GLD`, `SPY`, `QQQ`). Sin pre/post-market.
- WebSocket: solo de prueba en Basic (completo desde Pro). 429 = cuota del minuto agotada.
- Licencia: uso personal, **no comercial** ni para mostrar al público.

### Finnhub, plan gratis
- 60 llamadas/min. WS de trades `wss://ws.finnhub.io?token=` con 50 símbolos: `{"type":"subscribe","symbol":"AAPL"}` → `{"type":"trade","data":[{s,p,t,v,c}]}` + `ping`. Forex como `OANDA:EUR_USD`. Velas (`/stock/candle`) son premium.
- `/quote`: `c, d, dp, h, l, o, pc, t` (cambio del día frente al cierre anterior). `/stock/market-status?exchange=US` gratis: `isOpen, session, holiday`.

### Horario de mercado
- NYSE/Nasdaq: L–V 9:30–16:00 America/New_York (con `Intl` el cambio de hora sale solo). Festivos 2026: 1 ene, 19 ene, 16 feb, 3 abr, 25 may, 19 jun, 3 jul, 7 sep, 26 nov, 25 dic; cierre a las 13:00 el 27 nov y el 24 dic. 2027 (a verificar con NYSE): 1 ene, 18 ene, 15 feb, 26 mar, 31 may, 18 jun, 5 jul, 6 sep, 25 nov, 24 dic; cierre temprano 26 nov.
- Forex 24×5: domingo 17:00 → viernes 17:00 (Nueva York).

### Claves en el navegador
- XSS, extensiones o dependencias comprometidas pueden leer `localStorage`. Enviar la clave **solo a hosts fijos** del proveedor; CSP `connect-src` con esos hosts; campo `password` y mostrar solo los 4 últimos caracteres; botón "Borrar clave"; avisar de usar claves gratuitas. Cifrar con WebCrypto sin contraseña apenas aporta.

Fuentes: [Twelve Data – precios](https://twelvedata.com/pricing), [llms-full.txt](https://twelvedata.com/llms-full.txt), [créditos](https://support.twelvedata.com/en/articles/5615854-credits), [WebSocket FAQ](https://support.twelvedata.com/en/articles/5194610-websocket-faq), [Finnhub – precios](https://finnhub.io/pricing), [Finnhub swagger](https://finnhub.io/static/swagger.json), [NYSE – horarios](https://www.nyse.com/trade/hours-calendars).
