import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import { signAccessToken, verifyAccessToken } from '../../src/shared/jwt.js';

const env = { JWT_ACCESS_SECRET: 'x'.repeat(40), JWT_ACCESS_TTL: '15m' };
const user = { id: 'u1', role: 'BOX_OFFICE', companyId: 'c1' };

describe('jwt', () => {
  it('assina e verifica o token com os dados do utilizador', () => {
    const payload = verifyAccessToken(signAccessToken(user, env), env);
    expect(payload).toMatchObject({ sub: 'u1', role: 'BOX_OFFICE', companyId: 'c1', iss: 'palco' });
  });

  it('rejeita token adulterado', () => {
    const token = signAccessToken(user, env);
    expect(() => verifyAccessToken(`${token}x`, env)).toThrow();
  });

  it('rejeita segredo errado', () => {
    const token = signAccessToken(user, env);
    expect(() => verifyAccessToken(token, { ...env, JWT_ACCESS_SECRET: 'y'.repeat(40) })).toThrow();
  });

  it('rejeita tokens sem assinatura (alg none)', () => {
    const forged = jwt.sign({ role: 'ADMIN' }, '', { algorithm: 'none', subject: 'u1', issuer: 'palco' });
    expect(() => verifyAccessToken(forged, env)).toThrow();
  });

  it('rejeita token expirado', () => {
    const token = signAccessToken(user, { ...env, JWT_ACCESS_TTL: '-1s' });
    expect(() => verifyAccessToken(token, env)).toThrow(/expired/i);
  });
});
