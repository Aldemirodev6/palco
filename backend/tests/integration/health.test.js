import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { loadEnv } from '../../src/config/env.js';
import { createLogger } from '../../src/config/logger.js';
import { createApp } from '../../src/app.js';

const env = loadEnv();
const app = createApp({ env, logger: createLogger({ nodeEnv: 'test' }) });

describe('GET /api/v1/health', () => {
  it('responde 200 com estado ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('palco-api');
    expect(typeof res.body.uptime).toBe('number');
  });

  it('não expõe o cabeçalho X-Powered-By e aplica helmet', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('tratamento de erros', () => {
  it('devolve 404 em JSON para rotas inexistentes', async () => {
    const res = await request(app).get('/api/v1/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('devolve 400 para JSON malformado', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"quebrado":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('bloqueia origens não permitidas pelo CORS', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'http://malicioso.example');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
