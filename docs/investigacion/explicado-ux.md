# Investigación PR6: explicar la app a novatos

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-02). Los puntos 2, 3 y 5 son buenas prácticas y criterio propio. El punto 4 es **orientativo y no es asesoramiento legal**.

## 1. Ayudas "¿Qué es esto?"
- Se usa un **toggletip**: un botón ⓘ dedicado que solo abre la ayuda, nunca ejecuta otra acción.
- Nada de ayudas que dependan de pasar el ratón por encima ni de pulsación larga.
- **Formato**:
  - Móvil: hoja inferior corta.
  - Escritorio: el mismo botón abre un diálogo o popover.
  - Se cierra con Esc, tocando fuera o con "Cerrar", y el foco vuelve al ⓘ.
- **Contenido**:
  - Primero 1–2 frases (30–40 palabras) y "Ver más".
  - Al desplegar: **Qué es · Cómo leerlo · Ahora mismo** (con el valor actual) **· Ojo** (limitaciones).
- **Accesibilidad**: `aria-label="¿Qué es el RSI?"`, zona táctil de al menos 44 px. Nada esencial puede estar solo dentro de la ayuda.

## 2. Borradores de textos (base para `core/glossary.ts`)
- **Vela**: resume lo que hizo el precio en un periodo. El cuerpo va de la apertura al cierre y las mechas marcan el máximo y el mínimo. Como el parte del tiempo de un día.
- **Temporalidad**: lo que dura cada vela. Funciona como un zoom: 1 día es la película larga y 1 minuto, el detalle.
- **Volumen**: cuánto se ha comprado y vendido. Un precio con mucha actividad dice más, igual que un puesto con cola en el mercadillo frente a uno vacío.
- **Cambio 24 h**: lo que ha subido o bajado frente a hace 24 h. Es una ventana móvil, no "lo de hoy".
- **Rango 24 h**: el mínimo y el máximo de las últimas 24 h, y dónde está el precio ahora entre ellos.
- **Precio medio ponderado (VWAP)**: el precio medio dando más peso a donde más se negoció. Como una nota media en la que cuentan más los exámenes grandes.
- **SMA 50**: la media de los últimos 50 cierres. Suaviza para ver la tendencia, como la temperatura media del mes. Va algo por detrás del precio.
- **EMA 20**: una media que da más peso a lo reciente. Reacciona antes, pero también se despista más.
- **Bollinger**: dos líneas que se ensanchan cuando el precio se mueve mucho y se estrechan cuando está tranquilo. Tocar una banda no significa que vaya a rebotar.
- **RSI**: un número de 0 a 100 que mide el ritmo de las subidas frente a las bajadas. Por encima de 70 ha subido mucho y rápido; por debajo de 30, ha bajado mucho y rápido. Es un termómetro, no una predicción.
- **MACD**: compara una media rápida con una lenta. La línea es la diferencia, la señal es su media y el histograma, la distancia entre ambas. Si las barras crecen, el impulso aumenta.
- **Heikin-Ashi**: velas "alisadas" con promedios. Ayudan a ver la tendencia, pero sus precios no son los reales.
- **Sobrecompra/sobreventa**: ha subido o bajado mucho y rápido. No significa que vaya a girar.
- **Cruce de medias**: la media rápida atraviesa a la lenta. Llega tarde y en mercado lateral da muchos falsos avisos.
- **Divergencia**: el precio hace un máximo nuevo y el indicador no lo acompaña. A veces precede a un giro, a veces no.
- **Horario y retraso de la bolsa**: solo cotiza en el horario de su bolsa y algunos datos llegan con retraso. Las cripto cotizan 24 h.

## 3. Cómo presentar las señales
- **Redacción**: "lectura", "suele interpretarse como", "a veces precede a…, pero falla a menudo". Se habla del indicador, nunca del usuario.
- **Evitar**: imperativos (compra, vende, entra, sal), "oportunidad", objetivos de precio, stop, "barato" o "caro".
- **Siempre** el dato que la origina, el porqué y una fiabilidad **cualitativa**, nunca un porcentaje.
- **Lecturas contradictorias**: se muestran lado a lado ("Los indicadores no coinciden").
- **Resumen agregado**: solo descriptivo; si hay duda, fuera de la v1.
- **Colores**: neutros (azul, ámbar, gris) con icono y texto. Nada de un semáforo verde/rojo grande.
- **Actualización**: al cierre de cada vela, con histéresis y sin animaciones llamativas.
- **Aviso fijo y visible** en la sección de señales: "Información educativa y genérica. No es asesoramiento ni recomendación de inversión. El pasado no garantiza resultados; puedes perder dinero."

## 4. Marco regulatorio (orientativo, no es asesoramiento legal)
- **MAR** (art. 3.1.34–35) y la **Q&A 8.4 de ESMA**: una valoración de precio o un "valor justo" cuenta como recomendación implícita. Por tanto, **nada de objetivos de precio ni veredictos**.
- **Reglamento Delegado 2016/958**: impone obligaciones a quien produce recomendaciones; afecta sobre todo a profesionales.
- **MiFID II**: para que haya asesoramiento tiene que haber **personalización**. Unas lecturas genéricas e iguales para todos quedan lejos de eso.
- **MiCA** tiene su propio régimen para cripto (no verificado).
- **Qué reduce el riesgo**:
  - contenido educativo, descriptivo y genérico;
  - sin personalización ni remuneración;
  - uso privado entre amigos;
  - aviso visible.
- Si la app se hace pública, conviene consultar a un abogado o a la CNMV.

## 5. Introducción la primera vez
- **Máximo 3 pantallas, que se pueden saltar**:
  1. Esto es una vela.
  2. Las lecturas no son consejos.
  3. Toca ⓘ en cualquier sitio.
- Se puede volver a abrir desde Ajustes.
- **Opcional**: tarjetas contextuales la primera vez que se activa un indicador.

## Prioridades
- **Imprescindible**:
  - ⓘ accesible;
  - textos cortos con "Ver más";
  - lecturas descriptivas con su porqué y su fiabilidad;
  - aviso visible;
  - introducción que se puede saltar.
- **Opcional**:
  - glosario "Aprende";
  - "Ahora mismo";
  - tarjetas contextuales;
  - resumen descriptivo.
- **Evitar**:
  - ayudas que solo salen al pasar el ratón o con pulsación larga;
  - imperativos y objetivos de precio;
  - "COMPRA FUERTE";
  - semáforo de colores;
  - porcentajes inventados;
  - aviso solo en letra pequeña.

Fuentes: inclusive-components.design (tooltips & toggletips), Carbon Design System (toggletip), eBay evo-web (infotip), Visa design (tooltip), MDN (tooltip role), EUR-Lex (Reglamento 596/2014 y 2016/958), ESMA Q&A MAR, AFM (folleto sobre recomendaciones de inversión).
