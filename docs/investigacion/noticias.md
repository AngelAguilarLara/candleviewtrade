# Investigación: noticias en español (2026-12-04)

Investigación hecha con tres agentes en paralelo (`general-purpose`/sonnet): fuentes, técnica y UX. A eso se suman pruebas reales desde el navegador de la app (localhost) y con `curl`, y la crítica de un agente `Plan`/opus (al final).
[V] = comprobado; [?] = sin confirmar.

## Fuentes

| Fuente | Español | Desde el navegador (CORS) | Cuenta/clave | Por activo | Notas |
|---|---|---|---|---|---|
| Finnhub `/company-news` | No (inglés) | Sí [V] | Clave del usuario (ya la tiene) | Sí, por ticker de EE. UU. [V] | AAPL: 244 en 7 días, con `related` [V] |
| Finnhub `/news?category=crypto` | No | Sí [V] | Clave | No (categoría) | 89 titulares [V] |
| Finnhub `/news?category=general` | No | Sí [V] | Clave | No | 100, mezcla temas (uno de alimentación) [V] |
| Finnhub `/news?category=forex` | No | Sí [V] | Clave | No | Solo 1 titular [V] |
| Finnhub `/calendar/economic` | — | — | De pago (403) [V] | — | No viable |
| RSS Cinco Días (`feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/portada`) | Sí | Sí, `ACAO: *` [V] (200 en 0,2 s) | No | No (portada) | |
| RSS El País Economía (`feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/economia/portada`) | Sí | Sí [V] | No | No | |
| GDELT DOC 2.0 (`sourcelang:spanish`) | Sí | Irregular: `ACAO: *` en 200, pero el 429 llega sin CORS → "Failed to fetch" [V] | No | Por palabra clave | 12–17 s de respuesta y límite de 1 petición cada 5 s [V]; ruido alto. Términos: uso libre con cita [V] |
| Expansión, Europa Press, Investing ES, CriptoNoticias, BeInCrypto | Sí | No [V] | No | No | Solo con proxy |
| Google News RSS (`hl=es`) | Sí | No [V] | No | Sí (búsqueda) | La mejor búsqueda por tema; sin API oficial (términos [?]) |
| El Economista / Bolsamanía | Sí | Bloquean (403 / Cloudflare) [V] | — | — | No útiles |
| Cointelegraph ES | — | RSS retirado (410) [V] | — | — | |
| CryptoPanic, CoinDesk/CryptoCompare, Marketaux, GNews, NewsData, Currents, Alpha Vantage | Pocas en español | Sí, la mayoría | Cuenta y clave [V] | Varias | NewsAPI: el plan gratuito prohíbe producción y su CORS solo admite localhost [V] |
| Forex Factory JSON no oficial | — | No [V] | — | — | |
| Proxys CORS públicos | — | `corsproxy.io` pide clave; `allorigins` caído [V] | — | — | No recomendables (privacidad, fiabilidad) |
| Proxy propio Cloudflare Workers | — | Sí | **Cuenta del usuario** | — | Abre todos los RSS y Google News con lista blanca. Hay que preguntar antes |

## Traducción

- **API Translator de Chrome** (en el dispositivo, sin clave): solo Chrome/Edge de escritorio 138+. No hay en móvil, Firefox ni Safari [V]. En el navegador de pruebas (Chromium 156) existe, pero `availability()` no respondió en 5 s. Necesita un gesto del usuario y detección de funcionalidad.
- **DeepL Free**: sin CORS, no se puede usar desde el navegador [V].
- **MyMemory**: CORS sí, sin clave, pero la calidad es dudosa y la cuota se comparte por IP.
- **LibreTranslate**: la instancia oficial es de pago.

## Técnica (resumen)

- **Relevancia**: diccionario propio símbolo → alias (AAPL → Apple/iPhone; BTC → bitcoin; EUR/USD → euro/dólar/BCE/Fed…). Primero etiquetas del proveedor y después palabras clave con límites de palabra. Lista de exclusión ("manzana", "Big Apple"). Los nombres comunes (Meta, Visa, Target) exigen contexto.
- **Caché**: IndexedDB con los últimos titulares y su hora real, para el modo sin conexión. Refresco cada 5–10 min con la pestaña visible.
- **Deduplicación**: URL canónica y titular normalizado.
- **Seguridad**: solo texto plano (`DOMParser` + `textContent`, nunca `innerHTML`), solo URLs `https:`, `rel="noopener noreferrer"`, sin imágenes de terceros. Clave de Finnhub en la cabecera `X-Finnhub-Token` en vez de `?token=`.
- **Marcadores en el gráfico**: `createSeriesMarkers` (plugin de lightweight-charts v5) solo en `chartController.ts`. Agrupar por vela y limitar el número.
- **Calendario económico**: no hay fuente gratuita con CORS. La alternativa sería un JSON estático propio (FOMC/BCE se publican con meses de antelación).

## UX para público sin formación

- Sección "Noticias" dentro de "Lectura y datos", con 5 titulares y "Ver más". En PC, en el panel derecho. Sin pestaña propia por ahora.
- Por noticia: titular, medio, hora relativa y etiqueta de tema neutra. **Sin sentimiento** (empuja a actuar), sin imágenes, sin ordenar por "impacto", sin parpadeos ni contadores, sin rojo y verde.
- Aviso fijo: "Una noticia puede influir en el precio, o no. No es una recomendación."
- Marcadores en el gráfico: opcionales y desactivados por defecto, como mucho unos 8, con un símbolo neutro y el texto "que el precio se moviera a la vez no prueba que sea la causa".
- Inglés: etiqueta "EN" y "Traducir (automática)" marcada como tal.
- Base: estudios sobre sobrerreacción y sesgo de recencia de minoristas (Wharton, Kwon y Tang, Harvard CID). No hay estudios específicos de novatos y noticias: es inferencia.
- Referencias de patrón: TradingView (flujo de noticias, rayo en el eje de tiempo) y TC2000 (contador por vela).

## Crítica (`Plan`/opus) y propuesta resultante

- **Corrección técnica**: en Finnhub la clave va en `?token=`. La cabecera `X-Finnhub-Token` provoca una consulta previa CORS (preflight) que Finnhub rechaza (ya está anotado en `src/data/stocks/finnhub.ts`). Hay que reutilizar ese cliente y `redact`.
- **No aparentar lo que no hay**: las portadas en español casi nunca hablan del activo abierto. El bloque principal es **"Economía hoy (en español)"**, con Cinco Días y El País sin filtrar y ordenados por hora. Arriba van los que mencionan el activo, con la etiqueta "Menciona Apple". Diccionario pequeño y estricto (unos 20 activos, más el BCE y la Fed), con tests sobre titulares reales ("oro" y "euro" salen en todas partes).
- **GDELT descartado**: lento, limita las peticiones por IP y el 429 llega sin CORS.
- **Inglés**: aparte y plegado ("Sobre AAPL (en inglés, Finnhub)"), solo para **acciones** con clave. La categoría cripto de Finnhub solo sirve para BTC y ETH, y la de divisas trae 1 titular. **Sin traducción** en la primera PR.
- **UX**:
  - Sin notificaciones, contador, rojo y verde ni "ÚLTIMA HORA". No poner el precio junto al titular.
  - Aviso: "Una noticia puede influir en el precio, o no. Muchas veces el precio ya se había movido antes. No es una recomendación."
  - La sección empieza plegada.
- **Marcadores sobre las velas**: es lo más arriesgado por la falsa causalidad. Aplazados sin fecha, solo si el usuario los pide.
- **Detalles**:
  - Solo titular, medio, hora y enlace (nunca la entradilla), con "Fuente: Cinco Días" visible.
  - `DOMParser` con `text/xml` y solo `textContent`. Enlaces `https:` únicamente de dominios esperados.
  - Tiempo de espera de 5 s y última copia en IndexedDB.
  - Caché **por fuente**, no por símbolo.
  - Deduplicar por título normalizado.
  - Hora relativa con `Intl.RelativeTimeFormat('es')`.
- **Primera PR**: sección "Noticias" plegada al final de "Lectura y datos", con "Economía hoy" (5 titulares, hasta 15) y "Menciona…" arriba. Bloque en inglés solo para acciones con clave. Caché, aviso y ayuda.
- **Fuera de la primera PR**: GDELT, traducción, Finnhub cripto/divisas y los marcadores.
- **Pregunta al usuario**: una cuenta de Cloudflare resolvería a la vez el hosting HTTPS (Pages, para instalar la app en el móvil) y un proxy de noticias (Functions) con Expansión, Europa Press, Investing ES, CriptoNoticias y Google News en español.
