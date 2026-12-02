# Señales técnicas educativas — investigación (PR6)

> Resumen del subagente de investigación (2026-12-02). Las cifras de umbrales (0,1 %, 0,2 %, 1,5×, 120 velas) son
> propuestas de ingeniería razonables, no resultados publicados.

## Regla general
Evaluar sobre la **última vela cerrada**: nada parpadea con cada tick. La vela en curso se descarta.

## Evidencia (para el tono de los avisos)
- Brock, Lakonishok y LeBaron (1992): medias y rupturas batían al Dow en 1897-1986. Las réplicas fuera de muestra son ambiguas.
- Park e Irwin (2004/2007): de ~95 estudios, muchos positivos sufren sesgos. En la bolsa de EE. UU. la ventaja desaparece tras los años 80.
- Cripto: los backtests de RSI/MACD suelen quedar por debajo de comprar y mantener. Un análisis divulgativo midió el cruce alcista del MACD con un 49,1 % de acierto a 7 días, frente a una tasa base del 49,9 %.
- Volumen (Blume, Easley y O'Hara 1994): aporta información sobre la calidad de la señal de precio. Es un modificador, no una señal.
- Conclusión: las señales son **contexto, no predicción**.

## Reglas
- **RSI 14**: ≥70 sobrecompra, ≤30 sobreventa. "Sale de" = cruce en las últimas 3 velas cerradas. En tendencia fuerte, umbrales 80/20. Sin divergencias en v1 (subjetivas, repintan).
- **Medias**: precio vs EMA20/SMA50 con banda neutra del 0,1 %. Cruce EMA20/SMA50 reciente = 5 velas. Pendiente de la SMA50 a 10 velas, plana si es <0,2 %.
- **MACD**: cruce reciente = 3 velas (5 en ≥1 d). Mirar el signo del histograma y si crece o decrece. Un cruce bajo cero es menos fiable.
- **Bollinger**: %B >1 / <0 fuera, ≥0,95 / ≤0,05 tocando. El squeeze es la anchura mínima de 120 velas y no indica dirección. Fuera de banda en tendencia no es giro.
- **Volumen**: rvol = vela / media de las 20 cerradas previas. Alto si ≥1,5, bajo si ≤0,7. No proyectar la vela en curso. Sin volumen en divisas.
- **Tendencia**:
  - Alcista: precio > SMA50 y pendiente > +0,2 %.
  - Bajista: lo contrario.
  - Lateral: el resto.

## Combinar
Familias, sin contar dos veces lo correlacionado:
1. **Inercia**: mayoría de 4 (precio vs EMA20, precio vs SMA50, MACD vs 0, histograma). Cuenta si ≥3 de 4 coinciden.
2. **Extremo**: RSI y %B. Solo cuenta si coinciden. No cuenta en tendencia fuerte.
3. **Volumen**: refuerza la inercia, no vota.

Salida sin números: "mayormente alcistas / mixtas / mayormente bajistas". Si hay discrepancia o squeeze → "sin señal clara".

## Mínimos y temporalidad
- Mínimo de velas: SMA50 → 50; pendiente → 60; RSI → ~100; MACD → ~150; squeeze → 140; rvol → 21.
- 1 m / 5 m: "muy ruidoso". 1 semana: pocas velas.

## Fuentes
- https://econpapers.repec.org/RePEc:bla:jfinan:v:47:y:1992:i:5:p:1731-64
- https://ageconsearch.umn.edu/record/37487/files/AgMAS04_04.pdf
- https://link.springer.com/content/pdf/10.1007/s11408-023-00433-2.pdf
- https://pmc.ncbi.nlm.nih.gov/articles/PMC9920669/
- https://coinpaprika.com/education/crypto-indicators-actually-work
