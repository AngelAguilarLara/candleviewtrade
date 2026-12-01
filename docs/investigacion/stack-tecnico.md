# Investigación: stack técnico (2026-12-01)

Versiones comprobadas en el registro de npm y en GitHub ese día.

## Gráfico: TradingView lightweight-charts 5.3.0 (elegida)
- API v5: `chart.addSeries(CandlestickSeries, opts, paneIndex?)` (ya no existe `addCandlestickSeries()`); marcadores con `createSeriesMarkers()`; **paneles** integrados (volumen, RSI, MACD en su propio panel); series y primitivas personalizadas; en vivo `series.update(bar)` redibuja solo la última vela.
- Plugins oficiales desde 2026 (líneas de precio, línea vertical, sesiones…), `@tradingview/lwc-toolkit` 1.1.0. Sin kit completo de dibujo (líneas de tendencia/Fibonacci habría que hacerlas como primitivas).
- **Licencia Apache-2.0 + atribución obligatoria**: mostrar el aviso NOTICE de TradingView y un enlace a tradingview.com (`layout.attributionLogo: true` cubre el enlace).
- ~45 KB gzip, canvas, muy rápida en vivo, pellizco/arrastre/cruz táctil integrados. **Sin indicadores**: se calculan aparte.
- Alternativas: KLineChart 10.1.1 (indicadores y dibujo integrados; plan B si el dibujo es prioritario), ECharts 6.1 (pesada, no pensada para trading), Highcharts Stock (licencia comercial), SciChart (licencia comercial + WASM).

## Indicadores
Implementación propia en TypeScript (MA, EMA, RSI Wilder, MACD, Bollinger): pocas líneas, incrementales por tick, fáciles de testear. Alternativa: `trading-signals` 8.4.1 (MIT, API en streaming). Evitar `technicalindicators` (abandonada desde 2023).

## PWA
- `vite-plugin-pwa` 2.0.0 (Workbox 7.4.1), `registerType: 'autoUpdate'`, manifest con iconos 192/512/maskable, `virtual:pwa-register/react`, iconos con `@vite-pwa/assets-generator`.
- Precachear solo el shell; datos de mercado y WS siempre NetworkOnly.
- iOS: instalación manual (Compartir → Añadir a inicio), push solo instalada (16.4+), almacenamiento desalojable, **WS suspendidos en segundo plano** → reconectar y rellenar huecos en `visibilitychange`; `apple-touch-icon`, `viewport-fit=cover` + `env(safe-area-inset-*)`.

## Estado y estilos
- **Zustand 5.1.0** para estado de app (símbolo, temporalidad, ajustes, conexión). Los ticks **no** pasan por estado de React: van directos a la serie del gráfico; al store solo resúmenes con throttle.
- **Tailwind CSS 4.3.5** con `@tailwindcss/vite`. Mobile-first, unidades `dvh`, `autoSize: true` del gráfico.

## Tests
**Vitest 5.1.2**: indicadores contra valores de referencia, agregación de ticks→velas (límites, zonas horarias, desorden, duplicados), remuestreo, reconexión WS con backoff+jitter (temporizadores falsos y socket simulado), adaptadores por exchange. jsdom 31 + Testing Library para algunos componentes; Playwright más adelante.

## Nativo más adelante
Capacitor 9.0.0 para iOS/Android (mismo build de Vite); Tauri 2.13 solo si se quieren binarios de escritorio.

## Dependencias recomendadas
```json
"dependencies": { "lightweight-charts": "^5.3.0", "react": "^19.3.1", "react-dom": "^19.3.1", "zustand": "^5.1.0" },
"devDependencies": { "vite": "^8.4.0", "@vitejs/plugin-react": "^6.3.0", "typescript": "~5.9.3",
  "@types/react": "^19.3.3", "@types/react-dom": "^19.3.0", "tailwindcss": "^4.3.5", "@tailwindcss/vite": "^4.3.5",
  "vite-plugin-pwa": "^2.0.0", "workbox-window": "^7.4.1", "vitest": "^5.1.2", "@vitest/coverage-v8": "^5.1.2",
  "jsdom": "^31.0.1", "@testing-library/react": "^16.3.3", "@testing-library/jest-dom": "^8.0.0", "eslint": "^10.16.0" }
```
TypeScript: `latest` en npm es 7.0.2 (port nativo en Go); comprobar la última 5.x antes de fijarla. Node 26 cumple todos los requisitos.
