# Revisión general de la app (2026-12-06)

El usuario pidió "darle una vuelta a la aplicación" y luego "haz todo lo posible para que mejore y no haya errores". Hubo tres revisiones en paralelo:
- UX para principiantes (opus);
- técnica: tests, build, robustez (opus);
- funciones que faltan, con investigación web (sonnet).

A eso se suma un recorrido en el navegador (PC y 375×812). El crítico (Plan, opus) se colgó, así que las afirmaciones clave se comprobaron a mano en el código.

Se trabaja en **cinco bloques**, uno por rama y PR, en este orden. Estado al final de cada uno en `PROGRESO.md`.

## A. Fallos de datos y fechas (`fix/robustez-datos`)

- Un mercado retirado de Binance (400 / -1121) hacía reintentar para siempre y enseñaba "HTTP 400 en https://…". Ahora:
  - estado "No disponible", texto llano y botón "Buscar otro mercado";
  - sin reintentos.
- El 429/418 de Binance ahora respeta `Retry-After` y no olvida el host.
- Un bloqueo por país (451, que llega como error CORS opaco) no se detectaba en 24 h. Ahora, tras 3 "errores de red" seguidos con conexión, se vuelve a elegir host.
- La watchlist se quedaba con el host del primer arranque. Ahora lo sigue (`onBinanceHostChange`).
- Una red lenta podía acabar en Binance.US (otros precios) durante 24 h. Ahora:
  - principal y espejo se sondean a la vez;
  - Binance.US solo entra si los dos fallan, y se recuerda 1 h.
- Un fallo al abrir IndexedDB dejaba la caché apagada toda la sesión. Ahora se reintenta a los 30 s.
- Cuota de Twelve Data: dos peticiones a la vez pasaban el límite. Ahora la consulta se reserva antes del fetch y se devuelve si no hubo red.
- Divisas: el 25-dic y el 1-ene se daban por abiertos.
- Festivos de NYSE: había una lista que caducaba en 2027. Ahora se calculan por regla, sin listas, y se comprueban contra el calendario oficial 2026–2027.

## B. Claridad para principiantes

- No hay bienvenida general. Propuesta: tarjeta de primer uso ("esto es el precio de Bitcoin en dólares; cada vela = 1 hora…") con acceso a la Lectura. El botón "Volver a ver la bienvenida" debe enseñarla también.
- En el móvil, el botón "Lectura y datos" es solo una bombilla: darle texto.
- Jerga en lo que más se ve:
  - "Ap/Máx/Mín/Cie/Vol" en la tira del cursor;
  - "1S" (¿segundo?) y temporalidades sin `aria-label` largo;
  - "ƒx";
  - USDT sin explicar;
  - búsquedas de cripto sin nombre ("Bitcoin").
- Nombres de indicadores con parámetros ("EMA 20", "MACD (12, 26, 9)"), cuando las lecturas dicen "media rápida/lenta". Usar nombres llanos.
- Precios con subíndices ("0,0₅352"), ilegibles para un principiante.
- La hoja "Lectura y datos" ocupa unas 3 pantallas de móvil sin índice.
- La pestaña "Mercados" abre una pantalla titulada "Favoritos".
- Búsqueda: "oro", "ibex", "S&P" no dan nada útil.

## C. Legibilidad y accesibilidad

- Textos de 10–11 px; el aviso legal está a 11 px. Mínimo 12 px.
- Contraste:
  - blanco sobre el acento (#8b7cf6) da unos 3,3:1;
  - en tema claro, up/warn/down en texto de 12 px dan 3,4–4,2:1.
- Zonas táctiles menores de 44 px:
  - temporalidades;
  - herramientas;
  - píldora de estado (26 px);
  - "?";
  - orden.
- Lectores de pantalla: la píldora anuncia cada actualización y el resumen de la lectura lleva `role=status`.
- La estrella está anidada en `role=option`.
- Cuatro estilos de subtítulo de sección.
- Un chevron sin `motion-reduce`.
- Créditos: solo citan Binance; faltan Twelve Data, Finnhub y Cinco Días.

## D. Rendimiento y seguridad

- Un único trozo JS de 198 kB gzip, cuando el objetivo es menos de 150 kB. Separar react y lightweight-charts, y `React.lazy` en Ajustes, búsqueda, ayuda, noticias, eventos y bolsa.
- CSP (solo en build).
- Actualización de la PWA también al volver a la app (`visibilitychange`).
- Código muerto: `goToMarkets`, `KIND_LABEL`.

## E. Funciones nuevas (elegidas por valor para este público)

1. "¿Es normal este movimiento?": contexto de volatilidad con datos propios, sin inventar causas.
2. Compartir el gráfico, como imagen o enlace.
3. Mapa de calor de cripto (Binance `ticker/24hr`).

Descartadas por acercarse a empujar a invertir: cartera de práctica y "¿y si hubiera invertido…?". Aplazadas: alertas de precio con la app abierta, comparar activos y micro-lecciones.
