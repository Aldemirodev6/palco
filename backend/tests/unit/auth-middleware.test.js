import { describe, it, expect, vi } from 'vitest';
import { authenticate, authorize } from '../../src/middlewares/auth.js';
import { signAccessToken } from '../../src/shared/jwt.js';

const env = { JWT_ACCESS_SECRET: 'x'.repeat(40), JWT_ACCESS_TTL: '15m' };
const run = (mw, req) => {
  const next = vi.fn();
  mw(req, {}, next);
  return next;
};

describe('authenticate', () => {
  it('rejeita pedidos sem token', () => {
    const next = run(authenticate(env), { headers: {} });
    expect(next.mock.calls[0][0].status).toBe(401);
  });
  it('rejeita token inválido', () => {
    const next = run(authenticate(env), { headers: { authorization: 'Bearer lixo' } });
    expect(next.mock.calls[0][0].status).toBe(401);
  });
  it('define req.user com token válido', () => {
    const token = signAccessToken({ id: 'u1', role: 'VALIDATOR', companyId: 'c1' }, env);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const next = run(authenticate(env), req);
    expect(next).toHaveBeenCalledWith();
    expect(req.user).toEqual({ id: 'u1', role: 'VALIDATOR', companyId: 'c1' });
  });
});

describe('authorize', () => {
  it('permite perfis autorizados e bloqueia os restantes com 403', () => {
    expect(run(authorize('ADMIN'), { user: { role: 'ADMIN' } })).toHaveBeenCalledWith();
    const next = run(authorize('ADMIN'), { user: { role: 'CUSTOMER' } });
    expect(next.mock.calls[0][0].status).toBe(403);
  });
  it('devolve 401 sem utilizador autenticado', () => {
    const next = run(authorize('ADMIN'), {});
    expect(next.mock.calls[0][0].status).toBe(401);
  });
});
