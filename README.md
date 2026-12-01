# CandleViewTrade

Gráficos de velas **en tiempo real** para móvil y PC: cripto ya; acciones, forex y más en camino.

Web app (PWA) hecha con Vite + React + TypeScript y [lightweight-charts](https://github.com/tradingview/lightweight-charts) de TradingView.

## Qué hace ahora (v0.1)

- BTC/USDT en vivo desde Binance (sin clave), con respaldo automático si Binance está bloqueado en tu región.
- Velas, volumen, precio con destello al cambiar, cambio en 24 h, estado de conexión.
- Temporalidades 1m · 5m · 15m · 1h · 4h · 1D · 1S (teclas 1–7 en escritorio).
- Cruz con apertura/máximo/mínimo/cierre/volumen (pulsación larga en móvil, ratón en PC), botón "Ahora".
- Reconexión automática y relleno de huecos al volver a la app.
- Formato español (67.432,10) y hora local.

## Desarrollo

```powershell
npm install
npm run dev      # http://localhost:5173 (también desde el móvil en la misma red)
npm test
npm run build
```

Documentación del proyecto: [`docs/PROGRESO.md`](docs/PROGRESO.md) (estado y traspasos) y [`docs/PLAN.md`](docs/PLAN.md) (hoja de ruta).

## Licencias

Gráficos por [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/) (Apache-2.0). Datos de mercado de Binance.
