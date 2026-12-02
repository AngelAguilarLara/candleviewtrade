# Investigación PR6: reglas de lecturas técnicas y su fiabilidad

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-02).

> **Ojo:** el agente no pudo buscar en la web. El contenido sale de bibliografía conocida (Wilder 1978, Bollinger 2001, StockCharts ChartSchool, estudios académicos) y **las URLs no se han verificado**. No se citan tasas de acierto sin fuente.

Notación: `i` es la última vela **cerrada**.

## Reglas
### RSI(14)
- **Estados**: `≥70` es sobrecompra y `≤30` sobreventa. Son estados, no señales.
- **Salida de zona** (más útil):
  - Bajista: `rsi[i-1]≥70 && rsi[i]<70`.
  - Alcista: `rsi[i-1]≤30 && rsi[i]>30`.
- **Cruce de 50**: indica sesgo de impulso.
- **En tendencia**: el RSI oscila entre 40 y 80 (alcista) o entre 20 y 60 (bajista), según Cardwell y Brown. Una "sobrecompra" no implica giro.
- **Divergencias**: **fuera de la v1**. Dependen de pivotes que solo se confirman varias velas después y dan muchos falsos positivos.

### Medias
- **Posición**: `close > SMA50` indica sesgo alcista. Lo mismo para `EMA20` frente a `SMA50` (la posición es más estable que el cruce).
- **Cruce**: cambio de signo de `ema20 − sma50`. **No llamarlo "cruce dorado"**: ese es SMA 50/200 en gráfico diario. Usar "cruce alcista/bajista de medias 20/50".
- **Pendiente**: `(sma50[i] − sma50[i−10]) / sma50[i−10] / 10`. Plana si el valor absoluto es menor que ~0,05 % por vela (hay que calibrarlo).

### MACD(12, 26, 9)
- **Cruce línea/señal**: pesa más si es alcista bajo cero o bajista sobre cero.
- **Cruce de cero**: lento.
- **Histograma** creciendo tres velas seguidas: aviso temprano, no una señal.

### Bollinger(20, 2)
- **%B**: `(close − lower) / (upper − lower)`.
- **Cierre fuera de banda y vuelta dentro**: más relevante en mercado lateral.
- **Squeeze**: `bw = (upper − lower) / sma20` en su mínimo de las últimas 120 velas. Anuncia expansión, **no dirección**.
- **Caminar por la banda**: 3 de las 5 últimas velas cerca de la banda indican tendencia fuerte, no giro.

### Volumen relativo
- `rvol = vol[i] / media20(vol)[i−1]`.
- Confirma si es `≥1,5` y la vela es direccional. Es débil si es `<0,7`.
- No tiene dirección propia: **modula** la confianza de las demás lecturas.
- **Divisas: sin lectura de volumen**, porque no hay volumen real.

## Fiabilidad (evidencia)
- **No hay tasas de acierto universales.** Las cifras de blogs son sospechosas.
- Estudios académicos:
  - Brock et al. (1992): reglas de medias con resultados en el DJIA 1897–1986.
  - Park e Irwin (2007): revisión de 95 estudios. Unos 56 positivos, pero con *data snooping*, y el efecto se debilita después de 1990.
  - Neely et al. (2009): en divisas, el rendimiento decae con el tiempo.
  - Gerritsen et al. (2020): en Bitcoin hay algo, con cautela.
  - Chong, Ng y Liew (2014): MACD y RSI funcionan en algunos mercados y periodos, no de forma generalizable.
  - Chague et al. (2019): la gran mayoría de quienes hacen *day trading* pierde dinero.
- **Patrón general**:
  - Los osciladores (RSI) fallan más en tendencia.
  - Los cruces fallan más en mercado lateral, por retraso y señales en falso.
  - Las temporalidades cortas tienen más ruido.
  - En cripto, el 70/30 se alcanza a menudo.

## Motor de lecturas
- **Velas**: solo cerradas. La vela en curso se considera "en formación, no confirmada", porque puede repintar.
- **Mínimo de velas**: SMA 50 necesita ≥50; RSI, ~70; MACD, ~100. Por debajo, el estado es "datos insuficientes", no "neutral".
- **Histéresis** en los umbrales, para que la lectura no parpadee.
- **"Reciente"**: un evento puntual en las últimas 3 velas ("hace k velas"). Los estados se evalúan en `i`.
- **Clasificación**: {alcista, bajista, neutral} × {débil, moderada}. **Nunca "fuerte".**
- **Agregado**: solo descriptivo ("3 de 5 lecturas alcistas"), con cada lectura visible. Los indicadores están correlacionados: 3 de 5 no son pruebas independientes.
- **Régimen**:
  - Tendencia: pendiente de la SMA 50 marcada y el precio ≥20 velas del mismo lado.
  - Lateral: pendiente plana y ancho de banda bajo.
  - En tendencia se rebajan las lecturas contra la tendencia; en lateral, los cruces.
- **1m y 5m**: aviso de ruido.

## Trampas
- **Sesgo de anticipación**: no usar datos de la vela `i` para decidir en `i−1`.
- **Repintado** de la vela en curso.
- **Semilla de EMA y RSI**: los primeros valores no son fiables.
- **Divisas**: sin volumen.
- **Acciones de EE. UU.**: huecos entre sesiones y volumen distorsionado en apertura y cierre.
- **Cripto**: la vela diaria depende de la hora UTC.
- Son **descripciones del pasado, no predicciones**.

Fuentes canónicas (no reabiertas): StockCharts ChartSchool (RSI, MACD, Bollinger Bands, BandWidth, Moving Averages), Investopedia (RSI, MACD), Park e Irwin (2007, J. Economic Surveys), Brock et al. (1992, J. Finance 47(5)), Neely et al. (2009, JFQA 44(2)), Chague et al. (2019, SSRN 3423101).
