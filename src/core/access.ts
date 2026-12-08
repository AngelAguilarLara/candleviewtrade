/** Sesión de Cloudflare Access (la app publicada va detrás de un inicio de sesión con código por correo). */

/**
 * ¿Respuesta de Cloudflare Access en vez de la de la app? Con la sesión caducada redirige a su página de
 * entrada (con `redirect: 'manual'` llega como "opaqueredirect"), o responde 401/403 o una página HTML.
 * La app solo devuelve JSON o un 204 en `/api/`.
 */
export function looksLikeLogin(res: Response): boolean {
  if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) return true;
  if (res.status === 401 || res.status === 403) return true;
  return res.ok && /text\/html/i.test(res.headers.get('Content-Type') ?? '');
}
