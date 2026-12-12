import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { loadEnv } from '../../src/config/env.js';
import { createLogger } from '../../src/config/logger.js';
import { createApp } from '../../src/app.js';

const env = loadEnv();
const logger = createLogger({ nodeEnv: 'test' });

describe('GET /api/v1/health/ready', () => {
  it('devolve 200 quando a base de dados responde', async () => {
    const prisma = { $queryRaw: async () => [{ '?column?': 1 }] };
    const res = await request(createApp({ env, logger, prisma })).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ready', database: 'up' });
  });

  it('devolve 503 quando a base de dados falha', async () => {
    const prisma = {
      $queryRaw: async () => {
        throw new Error('ligação recusada');
      },
    };
    const res = await request(createApp({ env, logger, prisma })).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.database).toBe('down');
  });

  it('devolve 503 quando não há cliente de base de dados', async () => {
    const res = await request(createApp({ env, logger })).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
  });
});
