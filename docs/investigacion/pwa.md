# Investigación PR4: PWA instalable

Resumen del informe del subagente (`general-purpose`, sonnet, 2026-12-01). Lo marcado como [verificado] se comprobó en npm o en la documentación; el resto viene de su conocimiento.

## Plugin
- **Versiones** [verificado]:
  - `vite-plugin-pwa@2.0.0`, con peer `vite ^8.0.0` incluido.
  - `workbox-build` y `workbox-window` 7.4.1, que también son peers.
- **Configuración**:
  - `registerType: 'prompt'`: avisa de la nueva versión. `autoUpdate` recargaría y cortaría el WebSocket.
  - `injectRegister: 'auto'`, combinado con `useRegisterSW` (`virtual:pwa-register/react`).
  - Tipos: `/// <reference types="vite-plugin-pwa/react" />`.
  - `workbox.globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}']`.
  - `navigateFallback: 'index.html'`: vale porque las rutas son hash.
  - `cleanupOutdatedCaches: true`.
- **Comprobar actualizaciones**: llamar a `r.update()` cada hora en `onRegistered`, porque una PWA instalada rara vez se recarga.
- **Pruebas**: con `npm run build && npm run preview`. El service worker en modo dev queda desactivado.

## Manifest
- **Campos**: name, short_name, description, `lang: 'es'`, `id/start_url/scope: '/'`, `display: 'standalone'`, `theme_color` y `background_color` `#0e1116`, `categories: ['finance']`.
- **Iconos**: 192 y 512 con `any`, más un 512 `maskable` aparte.
- **`shortcuts`**: Mercados (`/#/mercados`).
- **`screenshots`** (narrow y wide): activan la instalación enriquecida. Son opcionales.

## Iconos
- **Generador** [verificado]: `@vite-pwa/assets-generator@2.0.0`. Usa `sharp` (binarios precompilados; en Windows x64 no compila).
- **Configuración**: `pwa-assets.config.ts` con `minimal2023Preset` e `images: ['public/logo.svg']`, ejecutado con `npx pwa-assets-generator`.
- **Genera**: pwa-64/192/512, maskable-icon-512, favicon.ico y apple-touch-icon-180x180.
- **Diseño maskable**: el motivo dentro del 80 % central, sobre `#0e1116`.

## Caché en tiempo de ejecución
- **Velas (klines)**: nada de Workbox, van en IndexedDB desde la app.
- **exchangeInfo**: podría ir en caché de Workbox, pero lo gestionamos en la app.
- **WebSocket**: no pasa por el service worker.

## iOS / instalación
- **iOS**:
  - No existe `beforeinstallprompt`, así que hay que mostrar una guía: Compartir → Añadir a pantalla de inicio.
  - Meta tags: `apple-mobile-web-app-capable` y `status-bar-style: black-translucent`.
  - La PWA instalada queda exenta del borrado de datos tras 7 días.
- **Android y escritorio**:
  - Capturar `beforeinstallprompt` y mostrar un botón "Instalar".
  - Ocultarlo tras `appinstalled` o si ya está en modo standalone.

Fuentes: vite-pwa-org.netlify.app (register-service-worker, assets-generator, frameworks/react, service-worker-precache) y el registro de npm.
