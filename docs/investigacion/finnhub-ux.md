# Investigación PR5b: UX de la segunda clave (Finnhub, "precio al segundo")

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-02). Se basa sobre todo en opinión de profesionales y blogs. **Los límites de Finnhub no están confirmados.**

## Ofrecer la mejora opcional
- **Dónde**: Ajustes › Bolsa y divisas, debajo de Twelve Data, con el título "Precio al segundo (opcional)".
- **Beneficio en una frase**: "Con una segunda clave gratuita, el precio de las acciones se mueve en directo, sin esperar al minuto siguiente. Si no la pones, todo sigue funcionando igual."
- **4 pasos**: 1) abrir finnhub.io; 2) crear una cuenta gratis; 3) copiar la clave del panel; 4) pegarla aquí.
- **Al guardar**: validar la clave y mostrarla enmascarada ("••••a3f9"). "Quitar clave" sin confirmaciones agresivas.
- **Privacidad**: "La clave se guarda solo en este dispositivo y se envía directamente a Finnhub."
- **Opcional**: tarjeta discreta en el gráfico tras unos 10 minutos usando la bolsa. "Ahora no" la oculta para siempre.
- **Evitar**:
  - mostrarla en el primer uso;
  - ventanas modales;
  - insistir;
  - las palabras "API", "token" o "WebSocket";
  - hacer sentir incompleta la experiencia sin la clave.

## Frescura del precio
- **Una sola etiqueta** junto al precio:
  - "En vivo": llegan operaciones;
  - "Actualizado a las 15:42": cada minuto;
  - "Cerrado…".
- **Sin datos en unos 60 s con el mercado abierto**: pasa a "Actualizado a las…" sin alarmar, solo en la ayuda. Fuera de horario, el silencio es normal.
- **Si se cae la conexión al segundo**: cambio silencioso a "cada minuto" y reintento en segundo plano.
- **Lenguaje de ritmo**: "al segundo" y "cada minuto", no "tiempo real" frente a "retrasado".

## Errores en llano (cada uno con una acción)
- **Clave inválida**: "Revisa que la hayas copiado entera". Recortar los espacios.
- **La clave ya se usa en otra pestaña o dispositivo** (solo una conexión): "Aquí verás el precio cada minuto". Entre pestañas del mismo navegador, coordinar con Web Locks o BroadcastChannel.
- **Límite superado**: se vuelve a "cada minuto" sin tratarlo como un fallo.
- **El activo no tiene precio al segundo** (p. ej. divisas): "Lo verás actualizado cada minuto". Sin la palabra "error".

## Atribución
- Línea discreta "Datos: Twelve Data · Finnhub", con solo los proveedores que se estén usando.
- Mantener la atribución de TradingView.

Fuentes: techinterview.org (liveness UX), web.dev (offline UX), Vaadin (connection indicator), Pleo (API keys UX), dev.to (BYOK; price pipeline transparency), finnhub.io/pricing, GitHub finnhubio/Finnhub-API#546.
