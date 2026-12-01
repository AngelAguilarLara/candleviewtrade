# Investigación: UX y diseño visual (2026-12-01)

Resumen del informe del subagente de UX. Recomendación: **chart-first, dark-first**; móvil con pestañas inferiores, escritorio con 3 paneles; un solo canvas de gráfico con gestos propios; subida/bajada por **color + forma**.

## Arquitectura
- **Móvil (<768px)**: pestañas inferiores **Watchlist · Gráfico · Ajustes**. Búsqueda = hoja a pantalla completa (lupa en cabecera/watchlist). Tocar el símbolo en la cabecera → hoja rápida con recientes/favoritos. Indicadores y tipo de gráfico en media hoja. Horizontal → modo inmersivo.
- **Tablet (768–1199px)**: watchlist como cajón lateral plegable.
- **Escritorio (≥1200px)**: watchlist izquierda fija (redimensionable/plegable) | gráfico central con barra superior | panel derecho opcional (detalles, OHLC). Búsqueda como paleta de comandos (Ctrl/Cmd+K o `/`). Ajustes en modal.
- Enlaces profundos: `/chart/BINANCE:BTCUSDT?tf=1h&type=candles`.

## Interacción con el gráfico
| Acción | Táctil | Ratón/teclado |
|---|---|---|
| Desplazar | arrastre 1 dedo con inercia | arrastrar; Shift+rueda |
| Zoom | pellizco anclado al centro | rueda/pellizco trackpad anclado al cursor; +/- |
| Cruz + OHLC | **pulsación larga (~300ms)** y arrastrar | hover |
| Reset al final | doble toque | doble clic; Inicio/Fin |
| Zoom eje precio | arrastrar el eje | arrastrar el eje |

- El gráfico nunca dentro de una página con scroll: `touch-action: none` en el canvas, `overscroll-behavior: contain` en el shell.
- Temporalidades como chips (1m 5m 15m 1h 4h 1D 1W), ≥44px en táctil; teclas 1–7 en escritorio.
- Tipos: Velas / Velas huecas / Heikin-Ashi / Línea / Área.
- Indicadores MVP: Volumen, SMA/EMA, Bollinger, RSI, MACD; cada uno como chip eliminable.

## Cabecera
- Siempre: símbolo + mercado, **último precio** grande (números tabulares), cambio abs y % con flecha ▲/▼, **punto de estado** (verde en vivo, ámbar "Reconectando…", gris "Retrasado/Offline" + hora), **estado de mercado** (Abierto/Pre/Post/Cerrado + cuenta atrás; cripto "24/7").
- Con cruz/hover: tira O/H/L/C/V/cambio reemplaza la cabecera (fijada arriba en táctil).

## Visual
- Tokens semánticos: `--bg --surface --surface-2 --grid --text --text-muted --accent --up --down --up-muted --down-muted --warn --focus`.
- Oscuro (por defecto): bg #0E1116, surface #161B22, grid #222A33. Claro: bg #FAFBFC, surface #FFFFFF, grid #E6E9EE. Respetar `prefers-color-scheme`.
- Acento original (p. ej. turquesa-violeta), no azul/amarillo de marcas conocidas.
- Presets subida/bajada: Verde/Rojo, **Azul/Naranja** (daltónicos), Monocromo, Invertido (rojo = sube). Siempre señal no cromática (flechas, velas huecas).
- Tipografía sistema/Inter, `font-variant-numeric: tabular-nums`. Densidad cómoda (44–48px) y compacta (32px), nunca <24px.
- Movimiento: destello de precio 400ms (máx ~2/s), sin animar la vela; respetar `prefers-reduced-motion`.

## Comodidad (valor/esfuerzo)
1. Recordar último estado — alto/bajo.
2. Recientes + favoritos — alto/bajo.
3. Watchlist con mini sparklines, reordenar, deslizar para borrar — alto/medio.
4. Atajos de teclado escritorio — medio/bajo.
5. Offline: shell PWA, últimas velas en caché, banner "Offline – datos de HH:MM", reconexión con backoff y relleno de huecos — alto/medio.
6. Vibración háptica (solo Android) — bajo/bajo.
7. Multigráfico escritorio — medio/alto.
8. Alertas de precio (requiere backend) — alto/alto, más adelante.

## Alcance
- **Fase 1 (MVP)**: shell responsive, gráfico en tiempo real (velas/línea/HA) con gestos, chips de temporalidad, volumen + 2–3 indicadores, cabecera con estado, búsqueda con recientes/favoritos, watchlist con sparklines, temas claro/oscuro + preset daltónicos, persistencia, PWA, banner offline.
- **Fase 2**: atajos y paleta de comandos, más indicadores, velas huecas, densidad compacta, inmersivo horizontal, háptica.
- **Fase 3**: multigráfico, dibujo, alertas push, sincronización de cuenta.

## Riesgos a probar pronto
Umbral pulsación larga vs. arrastre en iOS/Android reales; rendimiento de watchlist con 50+ sparklines (virtualizar); comportamiento al caerse y reconectar el websocket.
