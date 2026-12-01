# Investigación: fuentes de datos en tiempo real (2026-12-01)

CORS comprobado con `curl` y `Origin: http://localhost:5173`. Precios y límites según las webs de cada proveedor.

## Cripto (sin clave, funciona desde el navegador)
| Exchange | Histórico REST | Máx/petición | Tiempo real WS | Símbolos | CORS |
|---|---|---|---|---|---|
| **Binance** | `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=1000` | 1000 (peso 2; límite 6000/min/IP) | `wss://stream.binance.com:9443/ws/btcusdt@kline_1m` (combinado `/stream?streams=a@kline_1m/b@kline_1m`) | `/api/v3/exchangeInfo` | ✅ |
| **Espejo Binance** | `https://data-api.binance.vision/api/v3/klines` | igual | `wss://data-stream.binance.vision/ws/...` | igual | ✅ |
| **Binance.US** | `https://api.binance.us/api/v3/klines` | igual | `wss://stream.binance.us:9443/ws/...` | igual | ✅ |
| Bybit | `/v5/market/kline?category=spot` | 1000 | `wss://stream.bybit.com/v5/public/spot` `kline.1.BTCUSDT` | `/v5/market/instruments-info` | ✅ |
| OKX | `/api/v5/market/candles` (+ `/history-candles`) | 300 | `wss://ws.okx.com:8443/ws/v5/business` `candle1m` | `/api/v5/public/instruments` | ✅ |
| Coinbase | `/products/BTC-USD/candles?granularity=60` | ~300 | sin canal de velas (agregar desde `matches`) | `/products` | ✅ |
| Kraken | `/0/public/OHLC` | 720, solo recientes | `wss://ws.kraken.com/v2` `ohlc` | `/0/public/AssetPairs` | ✅ |

Intervalos Binance: 1s,1m,3m,5m,15m,30m,1h,2h,4h,6h,8h,12h,1d,3d,1w,1M. Binance.com devuelve 451 a IPs de EE. UU. → cadena de respaldo binance.vision → Binance.US.

## Acciones / ETF / forex / índices / materias primas (clave del usuario)
- **Twelve Data (la mejor opción)**: CORS ✅. Gratis 8 créditos/min, 800/día. Acciones/ETF EE. UU., forex y cripto. WS solo de prueba. **Bolsa europea (p. ej. SAN en Madrid) solo desde plan Pro.** Endpoints `/time_series`, `/symbol_search`, `/quote`. Licencia gratuita: uso personal, sin mostrar al público. Grow desde 29 $/mes.
- **Finnhub**: CORS ✅. Gratis 60/min, WS de trades con 50 símbolos (velas a construir en cliente). `/stock/candle` es **premium**. Gratis: `/search`, `/quote`. Uso personal.
- **Alpaca**: CORS ✅. Gratis solo feed IEX, WS 30 símbolos, sin los últimos 15 min de históricos. Solo EE. UU. Requiere clave secreta en el navegador (riesgo).
- **Massive (antes Polygon.io)**: gratis 5/min, solo fin de día, sin WS.
- **Alpha Vantage**: 25 peticiones/día; intradía es premium.
- **EODHD**: gratis 20/día fin de día; sin CORS. Tiempo real desde 29,99 €/mes con cobertura mundial (incluye Madrid).
- **FMP**: CORS ✅, plan gratis sin verificar (~250/día, fin de día).
- **Tiingo** y **Yahoo (no oficial)**: sin CORS; Yahoo además prohíbe este uso en sus términos. Descartados.

## Arquitectura recomendada
```ts
interface DataProvider {
  id: string; assetClasses: AssetClass[]; needsKey: boolean;
  searchSymbols(q: string): Promise<SymbolInfo[]>;
  getHistory(sym: string, tf: Timeframe, range: {from?: number; to?: number; limit?: number}): Promise<Candle[]>;
  subscribe(sym: string, tf: Timeframe, onCandle: (c: Candle) => void): Unsubscribe; // WS o sondeo
  capabilities: { timeframes: Timeframe[]; maxPerRequest: number; realtime: 'ws'|'poll'|'eod' };
}
```
- Orden: (1) Binance con respaldo binance.vision → Binance.US; (2) Bybit u OKX; (3) Twelve Data para acciones/forex/materias primas; (4) Finnhub WS opcional para ticks de EE. UU.
- `ProviderRegistry` que enruta por prefijo (`BINANCE:BTCUSDT`, `TD:AAPL`); `CandleAggregator` de ticks→velas; caché IndexedDB; limitador de tasa (token bucket) por proveedor.
- **Claves**: el usuario pega su propia clave en Ajustes; se guarda en local (opcionalmente cifrada con WebCrypto). Nunca en el bundle ni en `.env`. Solo se envía al host del proveedor. Aviso de que la clave queda en el dispositivo.
- **Sondeo sin WS**: última vela o `/quote` fusionada en la vela actual. Con 8/min de Twelve Data, ~1 símbolo cada 8–10 s. Pausar con pestaña oculta y fuera de horario; backoff ante 429; contador diario contra el límite de 800.

## Riesgos
- CORS (Yahoo, EODHD, Tiingo): marcar `browserSafe`; proxy opcional futuro (Cloudflare Worker / Vercel) que además oculte claves.
- Bloqueo regional (Binance en EE. UU.): cadena de respaldo y mostrar la fuente activa.
- Licencias: planes gratis son personales; distribución pública requeriría licencias de pago. Nunca scrapear Yahoo.
- Bolsa española/europea: sin fuente gratuita en tiempo real → función con clave de pago (Twelve Data Pro o EODHD).
