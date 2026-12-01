import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config';

/**
 * Iconos de la PWA a partir de public/logo.svg (`npm run generate-pwa-assets`).
 * Maskable y Apple con fondo del tema oscuro: el logo ya deja margen de zona segura.
 */
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    maskable: { ...preset.maskable, padding: 0.08, resizeOptions: { background: '#0E1116' } },
    apple: { ...preset.apple, resizeOptions: { background: '#0E1116' } },
  },
  images: ['public/logo.svg'],
});
