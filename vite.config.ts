/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import type { IncomingMessage, ServerResponse } from 'node:http';
import pkg from './package.json' with { type: 'json' };
import { handle } from './worker/proxy';

/**
 * Content-Security-Policy (solo en el build: el servidor de desarrollo necesita ws://localhost para
 * recargar en caliente). Lista blanca de los hosts de datos: Binance (REST y WebSocket, con sus
 * espejos de src/data/binance/hosts.ts), Twelve Data, Finnhub y el feed RSS de noticias.
 * Si se añade un proveedor nuevo, hay que añadir su host aquí o el navegador bloqueará la conexión.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  [
    "connect-src 'self'",
    'https://api.binance.com',
    'wss://stream.binance.com',
    'wss://stream.binance.com:443',
    'https://data-api.binance.vision',
    'wss://data-stream.binance.vision',
    'https://api.binance.us',
    'wss://stream.binance.us:9443',
    'https://api.twelvedata.com',
    'https://finnhub.io',
    'wss://ws.finnhub.io',
    'https://feeds.elpais.com',
  ].join(' '),
  "img-src 'self' data: blob:",
  // React (atributos style) y lightweight-charts ponen estilos en línea.
  "style-src 'self' 'unsafe-inline'",
  "worker-src 'self' blob:",
  "font-src 'self'",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'cvt-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
    },
  };
}

/**
 * `/api/*` en desarrollo y en `vite preview`: el mismo código que el Worker de Cloudflare (`worker/proxy.ts`)
 * con el `fetch` de Node, para que la app se comporte igual que publicada (sin Cloudflare Access). Va antes
 * del "fallback" de Vite, que si no devolvería index.html con un 200.
 */
function apiDevPlugin(): Plugin {
  const middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/')) return next();
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const request = new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers });
    handle(request, { fetch: (u, i) => fetch(u, i), now: () => Date.now() })
      .then(async (r) => {
        res.statusCode = r.status;
        r.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await r.arrayBuffer()));
      })
      .catch(() => {
        res.statusCode = 500;
        res.end();
      });
  };
  return {
    name: 'cvt-api-dev',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    cspPlugin(),
    apiDevPlugin(),
    // PWA instalable. 'prompt': la app avisa de una versión nueva en vez de recargarse sola
    // (recargar cortaría el WebSocket y el gráfico en mitad de una sesión).
    mode !== 'test' &&
      VitePWA({
        registerType: 'prompt',
        // La app publicada va detrás de Cloudflare Access: el navegador pide el manifiesto sin cookies salvo
        // con crossorigin="use-credentials"; sin eso Access lo redirige al login y no se puede instalar.
        useCredentials: true,
        injectRegister: 'auto',
        includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
        manifest: {
          id: '/',
          name: 'CandleViewTrade',
          short_name: 'CandleView',
          description: 'Gráficos de velas en tiempo real de cripto, acciones y más.',
          lang: 'es',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'any',
          theme_color: '#0E1116',
          background_color: '#0E1116',
          categories: ['finance'],
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            {
              name: 'Mercados',
              short_name: 'Mercados',
              url: '/#/mercados',
              icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
            },
          ],
        },
        workbox: {
          // Solo la "carcasa" de la app. Las velas van en IndexedDB desde la app (frescura controlada).
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
          navigateFallback: 'index.html',
          // El intermediario de noticias (Cloudflare) no es la app: abrir /api/… no debe dar index.html.
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
        },
      }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // React y lightweight-charts en archivos propios: cambian poco, así la caché del navegador
        // y del service worker los reutiliza entre versiones de la app.
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
            { name: 'charts', test: /[\\/]node_modules[\\/](lightweight-charts|fancy-canvas)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
}));
