# Traspaso — dónde se quedó el trabajo y cómo seguir

> **Léelo primero** si retomas el proyecto en otra sesión u otro ordenador. Resume el estado, lo que iba a hacer a continuación, cómo trabajo y las trampas conocidas. El detalle cronológico está en [`PROGRESO.md`](PROGRESO.md) y el plan general en [`PLAN.md`](PLAN.md).
>
> Última actualización: 2026-12-01.

---

## 1. Estado en una frase

PR1–PR3 están **fusionadas en `main`**. La **PR4 "PWA y resiliencia"** está **a medias** en la rama `feat/pr4-pwa`, con todo el código escrito y verde (105 tests y build), pero **sin probar en el navegador, sin revisión de código y sin fusionar**. Hay una PR en borrador en GitHub con el resumen.

| PR | Contenido | Estado |
|---|---|---|
| PR1 | BTC en vivo: gráfico de velas en tiempo real, reconexión, formato es-ES | ✅ `main` (#1) |
| PR2 | Mercados: búsqueda, favoritos con sparklines, pestañas móviles, 3 paneles en escritorio, histórico infinito, enlaces profundos | ✅ `main` (#2) |
| PR3 | Gráfico: 6 tipos, indicadores (Vol, EMA20, SMA50, BB, RSI, MACD), leyenda, Ajustes, tema claro/oscuro, paletas para daltonismo | ✅ `main` (#3) |
| **PR4** | **PWA instalable + caché IndexedDB + arranque sin conexión** | 🟡 **en curso** (`feat/pr4-pwa`) |
| PR4b | Panel de estadísticas 24 h en escritorio + watchlist sin conexión | pendiente |
| PR5 | Acciones y forex (Twelve Data / Finnhub, con claves del usuario) | pendiente |

---

## 2. Lo siguiente que iba a hacer (en orden)

1. **Arrancar en local** (sección 5) y probar en el navegador, en modo dev:
   - Con caché: abrir un par, recargar y comprobar que las velas aparecen **al instante** y que la píldora muestra "datos de HH:MM" hasta ponerse al día.
   - Ajustes › App: botón "Instalar" o guía de iOS.
   - "Borrar caché local" en Ajustes: vacía IndexedDB y no toca los favoritos.
   - Sin errores en la consola.
2. **Probar la PWA real** con `npm run build` y `npm run preview` (el service worker no funciona en dev):
   - Instalable, con manifest e iconos correctos (DevTools › Application, o Lighthouse).
   - Sin red (DevTools › Network › Offline) **y recargando**: la app arranca, pinta lo guardado, muestra "Sin conexión · datos de HH:MM" y al volver la red se pone al día sola.
   - Aviso de versión nueva: hacer un build distinto y recargar; debe salir "Hay una versión nueva · Actualizar".
3. **Revisión de código** con un agente `general-purpose` (modelo opus), como en las PR anteriores. Aplicar sus hallazgos y apuntarlos en `PROGRESO.md`.
4. **Abrir la PR** (o quitar el borrador de la existente) y **fusionarla** con `gh pr merge N --squash --delete-branch`, y después `git checkout main; git pull`.
5. Seguir con **PR4b** y luego con **PR5**. Cada una empieza con investigación en subagentes y un crítico (ver sección 3).

### Decisiones pendientes del usuario
- **Hosting HTTPS**: sin HTTPS no se puede instalar ni probar la PWA en el móvil, porque `http://IP-LAN` es un contexto inseguro. Opciones: Cloudflare Pages o Vercel (gratis, pero hay que crear una cuenta) o GitHub Pages (de pago con el repo privado). **Hay que preguntar antes de crear nada.**
- **Gestos táctiles** (pellizcar, pulsación larga): pendientes de probar en un móvil real.

### Qué contiene ya la rama `feat/pr4-pwa`
- `vite.config.ts`: `vite-plugin-pwa` 2.0 en modo `prompt`, manifest en español y precarga de la "carcasa" de la app. Se desactiva en los tests.
- Logo propio `public/logo.svg` (también es el favicon) e iconos generados con `npm run generate-pwa-assets` (configuración en `pwa-assets.config.ts`).
- `src/data/cache/db.ts`: IndexedDB con `idb`. Guarda series LRU (40 × 1500 velas) junto con el host de origen, los metadatos y la versión. Nunca lanza errores.
- `src/data/binance/catchUp.ts`: pone al día una serie pidiendo páginas hacia delante (`startTime`) sin perder el histórico.
- `src/data/binance/feed.ts` reescrito:
  - Orden de carga: caché → red → WebSocket.
  - Reintentos de 2 s hasta 30 s, e inmediato con el evento `online`.
  - No olvida el host si el fallo es de red.
- `src/chart/ChartView.tsx`: guarda en la caché cuando está al día, al cerrar cada vela, al ocultarse la página y al cambiar de símbolo.
- `src/app/pwa.tsx`: aviso de actualización persistente, instalación (`beforeinstallprompt` y guía de iOS) y `storage.persist()` solo si está instalada.

---

## 3. Cómo trabajo (método acordado con el usuario)

Las reglas permanentes están en [`../CLAUDE.md`](../CLAUDE.md). En la práctica, cada PR sigue este ciclo:

1. **Rama** `feat/prN-nombre`, creada desde `main` actualizado.
2. **Investigación en paralelo con subagentes** `general-purpose` (sonnet): uno técnico (APIs y librerías, con versiones verificadas en npm) y otro de UX/diseño. Sus resúmenes se guardan en `docs/investigacion/*.md`.
3. **Crítico** `Plan` (opus) sobre una propuesta concreta. Sus decisiones (qué arreglar y qué recortar a otra PR) se apuntan en `PROGRESO.md` antes de programar.
4. **Implementación**:
   - Primero la lógica pura con tests (Vitest).
   - Después la integración y la interfaz.
   - Tipos y tests en verde en cada paso.
5. **Prueba en el navegador** (panel de navegador de Claude):
   - Escritorio y móvil (375×812).
   - Consola sin errores.
   - Probar los casos límite, no solo el camino feliz.
6. **Revisión de código** con un agente `general-purpose` (opus) que busca solo fallos reales. Aplicar todo lo que encuentre y volver a comprobarlo en el navegador.
7. **PR y fusión** las hago yo sin pedir permiso (requisito del usuario), con build y tests en verde. El cuerpo de la PR se pasa con `--body-file`, porque en PowerShell 5.1 `--body` rompe las comillas.
8. **Registro**: `PROGRESO.md` se actualiza sobre la marcha, no al final.

Otras reglas:
- **Instalaciones**: lo estándar (paquetes npm, herramientas de desarrollo) lo instalo sin preguntar. Lo delicado (cuentas, servicios de pago, claves de API, cambios de seguridad) requiere **permiso previo**.
- **Diseño original**: no copiar la marca ni el aspecto de otras apps (TradingView, Binance…).
- Interfaz y documentación **en español**.
- **lightweight-charts**: mantener `attributionLogo: true` y la atribución a TradingView en Ajustes › Acerca de (licencia Apache-2.0).

---

## 4. Arquitectura (resumen)

```
src/
  app/        router (hash + capas en el historial), theme, pwa
  core/       tipos, formato es-ES, tiempo/huso, búsqueda, rutas, indicadores, sparkline (puro, sin React)
  data/       binance/ (hosts, rest, feed, watchFeed, catálogo+worker, catchUp), cache/db.ts, markets.ts, socket/
  chart/      chartController.ts (ÚNICO módulo que toca lightweight-charts), ChartView, ChartLegend, indicatorEngine
  state/      appStore, watchlistStore, settingsStore (Zustand persistido), liveMarket y marketBoard (fuera de React, rAF)
  features/   header, timeframes, watchlist, search, chartTools, settings, nav
  ui/         Sheet, toast, hooks
  styles/     tokens.css (ÚNICA fuente de colores: tema y paletas) + app.css (Tailwind 4)
```

Ideas clave:
- Rutas con hash: `#/mercados`, `#/grafico/BINANCE:BTCUSDT?tf=1h` y `#/ajustes`. La ruta es la fuente de verdad del símbolo y la temporalidad.
- Los datos en vivo nunca pasan por React en cada tick: se agrupan y se pintan una vez por fotograma.
- En el controlador del gráfico, `data[i]`, `times[i]` y los indicadores comparten índice con el índice lógico de lwc. El mapa de tiempos UTC → local corrige el cambio de hora.

---

## 5. Arrancar en otro ordenador

Requisitos: Git, **Node.js LTS**, GitHub CLI (`gh`, con sesión iniciada) y Claude Code.

```powershell
git clone https://github.com/AngelAguilarLara/candleviewtrade.git
cd candleviewtrade
git checkout feat/pr4-pwa
npm install
npm test
npm run dev
```

Si `npm` no se reconoce: `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor en http://localhost:5173 (con `--host`, accesible desde el móvil en la misma red) |
| `npm test` | Tests (Vitest) |
| `npm run build` | Tipos + build de producción, incluido el service worker |
| `npm run preview` | Sirve `dist/` para probar la PWA real |
| `npm run generate-pwa-assets` | Regenera los iconos desde `public/logo.svg` |

Después, en Claude Code, basta con decir "sigue con el proyecto". `CLAUDE.md` le indica que lea este archivo y `PROGRESO.md`.

---

## 6. Trampas conocidas

- **Panel de navegador de Claude oculto**: el gráfico se queda con ancho 0. El encuadre inicial ya espera a tener ancho.
- **Servidor de Vite colgado** tras cambiar de rama (404 o CSS sin estilos): reiniciarlo.
- **`preview_start` de Claude** no encuentra `.claude/launch.json`. Arrancar Vite en segundo plano (`node node_modules/vite/bin/vite.js --host --port 5173`) y abrir la URL.
- **jsdom** comparte el historial entre tests: medir `history.length` relativo, no absoluto.
- **lightweight-charts 5.3**:
  - `removeSeries` borra un panel vacío, por eso el panel 0 lleva `setPreserveEmptyPane(true)`.
  - `localization.priceFormatter` se aplica a todas las escalas, así que se usa un `priceFormat` personalizado por serie.
- **`npm audit`**: hay 4 avisos moderados de glob/minimatch dentro de `workbox-build`. Solo afectan al build y están aceptados.
- **`window.__cvt`** (solo en dev) expone el controlador del gráfico para depurar.
