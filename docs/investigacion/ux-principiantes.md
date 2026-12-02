# Explicar el mercado a principiantes — investigación UX (PR6)

> Resumen del subagente de investigación (2026-12-02). No es asesoramiento jurídico.

## "¿Qué es esto?"
- El "?" es un **toggletip**: se abre al tocar, no al pasar el ratón (el hover no existe en táctil).
  - Escritorio: popover no modal.
  - Móvil: hoja inferior (Apple HIG desaconseja popovers en pantallas compactas).
- Zona táctil de 44 px aunque el icono sea pequeño. `aria-expanded` y `aria-controls`. Esc cierra y devuelve el foco (WCAG 1.4.13).
- Contra la saturación:
  - "?" en etiquetas de indicadores y paneles, no en cada número.
  - 1-2 frases (~150 caracteres) y "Saber más" al glosario.
  - Un solo popover abierto a la vez.
  - Pista única la primera vez.
- Los avisos de riesgo **no** van en popovers: van siempre visibles.

## Señales honestas
- Lista de razones ("lectura + significado + límite") antes que cualquier medidor.
- El resumen global es engañoso si suma indicadores correlacionados:
  - Agrupar por familias.
  - Mostrar siempre la temporalidad.
  - Sin etiqueta de acción.
- Nada de agujas ni semáforos de "compra fuerte".
- Vocabulario: "podría", "a veces", "falla a menudo". Nunca "compra/vende", "señal fuerte", porcentajes inventados.
- Mostrar siempre el contraejemplo (RSI >70 durante semanas en tendencia).

## Marco regulatorio (España/UE, orientativo)
- MAR 596/2014, art. 3.1.35: es "recomendación de inversión" lo que sugiere, explícita o implícitamente, una estrategia, si se difunde al público. ESMA es estricta: decir "infravalorado" puede bastar.
- MiFID II: el asesoramiento es la recomendación personalizada. Lo genérico no es asesoramiento, pero si es público sigue en MAR.
- App privada entre amigos: riesgo bajo. Aun así, se redacta como si fuera pública:
  - Describir, no prescribir.
  - Sin "barato" ni objetivos de precio.
  - No personalizar.
  - Alcistas y bajistas con el mismo peso.
  - Declarar que no hay intereses.
  - Aviso fijo visible.

## Fuentes
- NN/g tooltips: https://nngroup.com/articles/tooltip-guidelines
- WCAG 1.4.13: https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus
- Toggletips: https://inclusive-components.design/tooltips-toggletips/
- Apple HIG popovers/sheets: https://developer.apple.com/design/human-interface-guidelines/popovers
- CNMV guía finfluencers: https://www.cnmv.es/DocPortal/Publicaciones/Guias/GuiaparaFinfluencers.pdf
- ESMA Q&A MAR: https://www.esma.europa.eu/publications-data/questions-answers/1738
