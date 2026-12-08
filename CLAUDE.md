# CandleViewTrade — instrucciones para Claude

App multiplataforma (móvil + PC) para ver **gráficos de velas en tiempo real** de cripto, acciones, forex, índices, materias primas, etc. Es un visor (sin órdenes de trading por ahora).

## Antes de nada (al empezar una sesión nueva)

1. Lee **`docs/TRASPASO.md`**: dónde se quedó el trabajo, qué iba a hacer después, cómo trabajo y trampas conocidas.
2. Lee **`docs/PROGRESO.md`** entero: estado actual, decisiones tomadas e historial detallado.
3. Revisa `git branch -a`, `git log --oneline -20` y `gh pr list` (incluidas PR en borrador) para ver lo último que se hizo.
4. Continúa desde "Lo siguiente que iba a hacer" de `docs/TRASPASO.md` (y "Siguientes pasos" de `PROGRESO.md`).
5. Al terminar o pausar un bloque de trabajo, **actualiza `docs/TRASPASO.md`** además de `PROGRESO.md`, y sube la rama a GitHub para que se pueda retomar desde otro ordenador.

## Requisitos permanentes del usuario

- **Registro de traspaso obligatorio**: todo lo que se haga (decisiones, cambios, instalaciones, problemas, pendientes) se apunta en `docs/PROGRESO.md` sobre la marcha, no al final. Debe bastar para que otra sesión retome el trabajo sin el historial de chat.
- **Pull requests y fusión**: Claude crea las ramas, abre las PR con `gh` y las fusiona él mismo a `main` cuando el trabajo está verificado (build + tests en verde). No hace falta pedir permiso para fusionar.
- **Instalaciones**: Claude decide e instala por su cuenta lo necesario y estándar (dependencias npm, herramientas de desarrollo tipo Node.js). Para cosas delicadas (software de sistema poco común, servicios/cuentas de pago, claves de API, cambios de seguridad) **pide permiso antes**.
- **Investigación con subagentes**: para cada bloque de trabajo relevante, lanzar varios subagentes que investiguen en paralelo (datos, técnica, UX/diseño) y uno que critique/debata la propuesta antes de construir. Objetivo: la app más cómoda de usar y más agradable visualmente.
- **Elegir bien cada subagente** según la tarea (tipo y modelo):
  - Investigación web (APIs, librerías, precios, patrones UX) → `general-purpose` (tiene WebSearch/WebFetch).
  - Buscar o localizar código en el repo → `Explore` (solo lectura, rápido).
  - Diseñar arquitectura, planificar o criticar/debatir una propuesta → `Plan`.
  - Implementar piezas independientes en paralelo → `general-purpose` con `isolation: "worktree"` si tocan archivos distintos.
  - Revisión de código antes de fusionar → `/code-review` o un agente `general-purpose` revisor.
  - Dudas sobre Claude Code / API de Claude → `claude-code-guide`.
  - Modelo: tareas mecánicas o búsquedas sencillas → `haiku`; investigación normal → `sonnet`; diseño, crítica y decisiones difíciles → `opus`.
- **Libertad creativa**: Claude tiene libertad de diseño, pero el diseño debe ser original (no copiar la marca o aspecto de otras apps).
- Idioma: el usuario habla español; la UI de la app y la documentación en español.
- **Tutorial para amigos (2026-12-08)**: `docs/TUTORIAL.md` explica a un amigo del usuario, sin formación, cómo abrir, instalar y usar la app. **Mantenerlo al día en la misma PR** que cualquier cambio que se note al usarla: funciones nuevas, textos o botones que cambian, pasos de instalación o de claves, la dirección publicada. Añadir siempre una línea en "Novedades" (lo más nuevo arriba). Mismo lenguaje llano y mismos nombres que se ven en pantalla.
- **Público (2026-12-02)**: la usarán el usuario y sus amigos, **sin formación en bolsa ni trading**. Todo debe ser lo más familiar posible: lenguaje llano, sin jerga sin explicar, cada dato e indicador con su explicación ("¿qué es esto?") a mano. Quieren ver **señales de posible compra/venta y el porqué**: se muestran como lectura educativa de los indicadores ("el RSI está en sobreventa: a veces precede a un rebote, pero falla a menudo"), nunca como recomendación ni garantía, con un aviso claro de que no es asesoramiento financiero y de que las señales técnicas se equivocan con frecuencia.

## Entorno

- Windows 11, PowerShell. Node.js LTS instalado con winget (v26.x) en `C:\Program Files\nodejs` (si `node` no se reconoce en una shell vieja, añadirlo al PATH de la sesión).
- Repo: https://github.com/AngelAguilarLara/candleviewtrade (privado). Carpeta local: `Desktop\candleviewtrade` (en un PC es `C:\Users\aguil\...`, en otro `C:\Users\Angel\...`).

## Comandos

(En PowerShell, si `npm` no se reconoce: `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.)

- `npm run dev` — servidor de desarrollo en http://localhost:5173 (con `--host`, accesible desde el móvil en la misma red).
- `npm test` — tests unitarios (Vitest).
- `npm run build` — comprobación de tipos + build de producción en `dist/`.
- `npm run typecheck` — solo tipos.

## Arquitectura (resumen; detalle en `docs/PLAN.md`)

- `src/core/` tipos y formato es-ES (precios, fechas). Sin React.
- `src/data/` proveedores de datos. `binance/feed.ts` = histórico REST + WS (kline, aggTrade, miniTicker); `socket/ReconnectingSocket.ts` = reconexión, vigilante y relleno de huecos. Sin React.
- `src/chart/chartController.ts` (gráfico principal) y `src/chart/compareChart.ts` ("Comparar") son los **únicos** módulos que tocan lightweight-charts. Colores desde tokens CSS (`src/styles/tokens.css`).
- `src/state/appStore.ts` (Zustand persistido: símbolo, temporalidad); `src/state/liveMarket.ts` (precios en vivo fuera de React, notifica una vez por fotograma).
- `src/features/` componentes de UI.
- Licencia de lightweight-charts: mantener `attributionLogo: true` y el aviso de TradingView.
