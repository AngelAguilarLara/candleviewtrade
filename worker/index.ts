/**
 * Entrada del Worker de Cloudflare. La app (archivos de `dist/`) la sirve Cloudflare sin pasar por aquí;
 * solo `/api/*` llega a este código (ver `wrangler.jsonc`). Este archivo solo puede exportar el manejador:
 * Cloudflare toma cualquier otra exportación como un punto de entrada.
 */
import { handle } from './proxy';

export default {
  fetch(req: Request): Promise<Response> {
    return handle(req, { fetch: (u, i) => fetch(u, i), now: () => Date.now() });
  },
} satisfies ExportedHandler;
