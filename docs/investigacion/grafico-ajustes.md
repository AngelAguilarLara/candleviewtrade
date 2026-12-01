# Investigación PR3: indicadores, tipos de gráfico, ajustes y paletas

Este documento resume los informes de 2 subagentes (`general-purpose`, sonnet, 2026-12-01).

## lightweight-charts 5.3 (verificado contra typings.d.ts)

### Paneles
- `chart.addSeries(def, opts, paneIndex)` crea el panel si no existe.
- Métodos útiles:
  - en el gráfico: `chart.panes()`, `removePane(i)`;
  - en el panel (`IPaneApi`): `setHeight(px)`, `setStretchFactor(n)`;
  - en la serie: `series.moveToPane(i)`.
- Si se quita la última serie de un panel, el panel desaparece (salvo `preserveEmptyPane`). Los índices se reordenan.
- La cruz es única y está sincronizada. El zoom y el desplazamiento horizontal son globales.
- Separador: `layout.panes.{enableResize, separatorColor}`. En móvil conviene `enableResize: false`.

### Tipos de gráfico
- Velas y barras: `CandlestickSeries` y `BarSeries`.
- Línea y área: `LineSeries` y `AreaSeries`, con datos `{time, value}`.
- Velas huecas: `upColor: 'transparent'` + `borderUpColor` + `wickUpColor`.
- Heikin-Ashi: se calcula aparte y se pinta como velas.
- Para cambiar de tipo: `removeSeries` + `addSeries`. Antes hay que guardar y restaurar `getVisibleLogicalRange()`.

### Indicadores superpuestos
- `LineSeries` con `lastValueVisible:false`, `priceLineVisible:false`, `crosshairMarkerVisible:false`.
- `WhitespaceData` (`{time}`) para los puntos sin valor.
- Bollinger: sin relleno nativo, que necesitaría una serie custom o una primitive. En v1, 3 líneas.

### En vivo
- `update()` sustituye o añade el último punto.
- Si se antepone histórico, se recalcula todo.
- RSI de Wilder y MACD 12/26/9 con señal EMA 9.
- Bollinger con σ poblacional.

### Leyenda
- `subscribeCrosshairMove` → `param.seriesData.get(serie)` y `param.paneIndex`.
- Sin cruz: se muestran los últimos valores.

### Rendimiento
- Cada serie añade coste de pintado y de cruz. En móvil, máximo unas 4–6 series con 20k barras.
- `conflationThresholdFactor` (v5.1) para datos grandes.
- Issue #1875: `setData` puede mover el rango, así que hay que restaurarlo.

## UX

### Indicadores
- Botón ƒx que abre una hoja inferior al 60 % en móvil y un popover en escritorio, con interruptores.
- Grupos:
  - Superpuestos: SMA 50, EMA 20, Bollinger 20/2.
  - Paneles: RSI 14 con guías 30/70, MACD 12/26/9.
  - Volumen: superpuesto abajo.
- Periodos fijos en v1.
- Paneles inferiores: máximo 2 en móvil, de 88–96 px cada uno, dejando al gráfico principal al menos el 55 % del alto. En escritorio, 120–140 px.

### Leyenda
- Arriba a la izquierda, con punto de color, nombre y valor.
- Con 3 indicadores o más, se pliega.

### Colores de indicadores (Okabe-Ito)
| Indicador | Oscuro | Claro |
|---|---|---|
| SMA | #f2c200 | #b45309 |
| EMA | #56b4e9 | #0b7285 |
| BB | #9b5de5 | #7a4fd6 |
| RSI | #e69f00 | #c2410c |
| MACD (línea / señal / histograma) | #56b4e9 / #e69f00 / #8b95a5 | #0072b2 / #d55e00 / #6b7280 |

Además del color, se distinguen por grosor y estilo de trazo.

### Tipo de gráfico
- Un botón con el icono del tipo activo, junto a las temporalidades. Abre una rejilla de 3×2 en móvil y un menú en escritorio.
- Heikin-Ashi lleva la etiqueta "HA" y avisa de que su OHLC no es el real. El precio de la cabecera es siempre el real.

### Ajustes
- **Apariencia**: tema Sistema/Oscuro/Claro, colores de subida y bajada, destellos.
- **Datos**: fuente, borrar caché con confirmación, restablecer.
- **Acerca de**: versión, aviso de que no es asesoramiento, licencias.
- **TradingView**: se mantiene `attributionLogo` y se añade la línea "Gráficos con Lightweight Charts™ de TradingView" con enlace, más la licencia Apache-2.0 y el NOTICE del paquete.

### Paletas (subida / bajada)
| Paleta | Oscuro | Claro |
|---|---|---|
| Verde-rojo | #2ecc8f / #ff5c5c | #1a7f4b / #c62828 |
| Azul-naranja | #56b4e9 / #e69f00 | #0072b2 / #c2410c |
| Turquesa-magenta (tritanopía) | #2a9d8f / #ff5c5c | #0b7285 / #c2255c |

Para no depender solo del color, las velas huecas sirven como opción de forma.

### Panel derecho (≥1200 px, 300–320 px, plegable)
- **Incluir**: precio y % 24 h, rango 24 h con marcador, volumen 24 h, cuenta atrás de la vela con barra y OHLCV de la vela actual.
- **Evitar**: libro de órdenes y botones de compra.

Fuentes: docs de lightweight-charts (panes, IPaneApi, release notes, migración v4→v5), data.europa.eu (paletas accesibles), Datawrapper (daltonismo), paletas de M. Krzywinski, ayuda de TradeStation, Pepperstone, MetaMask y Tapeboard.
