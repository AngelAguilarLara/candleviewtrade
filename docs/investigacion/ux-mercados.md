# Investigación UX — búsqueda, watchlist, layout y enlaces (PR2)

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-01). Las cifras marcadas "criterio" no tienen fuente: son juicio propio.

## Búsqueda
- **Móvil**: pantalla completa, con autofocus y "Cancelar" visible. Nada de hoja inferior parcial.
- **Escritorio**: paleta modal centrada de 560 px y máx. 60 vh. Se abre con `/` o `Ctrl/⌘+K` y se cierra con Esc, clic fuera o atrás.
- **Filas**: 48 px en móvil, 40 px en escritorio. Base en negrita, "/USDT" atenuado, mercado y estrella.
- **Normalización**: minúsculas, sin `/ - _ espacio`, y alias de nombres (bitcoin→BTC).
- **Ranking**: par exacto > base exacta > prefijo de base > alias > contiene. Desempate: USDT > FDUSD/USDC > BTC/ETH, y después volumen. 30–50 resultados.
- **Estado vacío**: recientes (máx. 8), favoritos y populares. Sin resultados: sugerencia.
- **ARIA**: combobox + listbox con `aria-activedescendant`. ↑/↓/Enter/Esc, `scrollIntoView({block:'nearest'})` y `aria-live` con "N resultados".

## Watchlist
- **Fila móvil**: 60 px. Símbolo, sparkline 64×28, precio tabular y % 24 h en píldora con signo y flecha (no solo color).
- **Favoritos**: estrella en la búsqueda y en la cabecera del gráfico. Quitar con menú/pulsación larga y "Deshacer" 5 s. Evitar deslizar como única vía.
- **Reordenar a mano**: v2. En v1, selector de orden (manual / % / volumen).
- **Destellos**: fondo alpha ≤ 0,15, 300–400 ms, máx. 1 cada 500 ms por fila. Con reduced-motion, sin animación.
- **Sparklines**: 1h × 24, refresco cada 5 min y último punto en vivo. SVG polyline vale para <50 filas y es más accesible.

## Layout (criterio)
- `<768 px`: pestañas inferiores de 56 px + safe-area.
- `768–1199 px`: watchlist de 280 px + gráfico.
- `≥1200 px`: 3 paneles: watchlist 300 px, gráfico y panel derecho de 320 px colapsable.
- **Panel derecho**: precio y % grandes, rango máx/mín 24 h con barra, volumen 24 h, último tick y estado. Evitar libro de órdenes y botones de compra falsos.

## Enlaces profundos
- Al cambiar la temporalidad: `replaceState`. Al cambiar de símbolo: nueva entrada en el historial.
- La búsqueda abierta empuja una entrada de historial, y atrás la cierra. Hay que evitar el doble pop.
- Si se arranca en un enlace profundo, se inserta una entrada base para que atrás no saque de la PWA.
- Un símbolo desconocido muestra un aviso y vuelve al de por defecto.

Fuentes: NN/g (bottom sheet), W3C APG combobox, MDN combobox y trastornos fotosensibles, web.dev motion, SvelteKit shallow routing, entre otras (ver informe original en el historial de la sesión).
