import { describe, expect, it } from 'vitest';
import { looksLikeLogin } from './access';

describe('looksLikeLogin (sesión de Cloudflare Access caducada)', () => {
  const res = (status: number, type?: string) => new Response(status === 204 ? null : 'x', { status, headers: type ? { 'Content-Type': type } : {} });

  it('redirección, 401, 403 o una página HTML: es la entrada de Access', () => {
    expect(looksLikeLogin(res(302))).toBe(true);
    expect(looksLikeLogin(res(401))).toBe(true);
    expect(looksLikeLogin(res(403))).toBe(true);
    expect(looksLikeLogin(res(200, 'text/html; charset=utf-8'))).toBe(true);
  });

  it('las respuestas de la app y los errores del servidor no lo son', () => {
    expect(looksLikeLogin(res(204))).toBe(false);
    expect(looksLikeLogin(res(200, 'application/json'))).toBe(false);
    expect(looksLikeLogin(res(502, 'application/json'))).toBe(false);
    expect(looksLikeLogin(res(500, 'text/html'))).toBe(false);
  });
});
