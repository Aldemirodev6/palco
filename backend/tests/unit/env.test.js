import { describe, it, expect } from 'vitest';
import { loadEnv } from '../../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  QR_HMAC_SECRET: 'c'.repeat(32),
  PAYMENT_WEBHOOK_SECRET: 'd'.repeat(32),
};

describe('loadEnv', () => {
  it('aplica valores por omissão e converte tipos', () => {
    const env = loadEnv({ ...valid, PORT: '4000' });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.CURRENCY).toBe('AOA');
    expect(env.SEAT_HOLD_MINUTES).toBe(10);
  });

  it('converte CORS_ORIGINS numa lista', () => {
    const env = loadEnv({ ...valid, CORS_ORIGINS: 'http://a.com, http://b.com' });
    expect(env.CORS_ORIGINS).toEqual(['http://a.com', 'http://b.com']);
  });

  it('falha quando faltam variáveis obrigatórias', () => {
    expect(() => loadEnv({})).toThrow(/Configuração de ambiente inválida/);
  });

  it('rejeita segredos curtos', () => {
    expect(() => loadEnv({ ...valid, JWT_ACCESS_SECRET: 'curto' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('devolve objeto imutável', () => {
    const env = loadEnv(valid);
    expect(Object.isFrozen(env)).toBe(true);
  });
});
