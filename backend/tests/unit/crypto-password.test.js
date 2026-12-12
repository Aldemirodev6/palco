import { describe, it, expect } from 'vitest';
import { sha256, randomToken } from '../../src/shared/crypto.js';
import { hashPassword, verifyPassword } from '../../src/shared/password.js';

describe('crypto', () => {
  it('sha256 é determinístico e tem 64 caracteres hex', () => {
    expect(sha256('palco')).toBe(sha256('palco'));
    expect(sha256('palco')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('randomToken gera valores únicos e seguros para URL', () => {
    const tokens = new Set(Array.from({ length: 100 }, () => randomToken()));
    expect(tokens.size).toBe(100);
    expect([...tokens][0]).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe('password', () => {
  it('nunca guarda texto simples e verifica corretamente', async () => {
    const hash = await hashPassword('Senha1234', 4);
    expect(hash).not.toContain('Senha1234');
    expect(await verifyPassword('Senha1234', hash)).toBe(true);
    expect(await verifyPassword('outra', hash)).toBe(false);
  });
});
