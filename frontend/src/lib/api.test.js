import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosError } from 'axios';
import { api, getErrorMessage, refreshAccessToken, setAccessToken, setOnAuthLost } from './api.js';

const unauthorized = (config) =>
  new AxiosError('401', 'ERR_BAD_REQUEST', config, null, { status: 401, data: {}, headers: {}, config });
const ok = (config) => ({ data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config });

beforeEach(() => {
  vi.restoreAllMocks();
  setAccessToken(null);
  setOnAuthLost(() => {});
});

describe('refreshAccessToken', () => {
  it('pedidos simultâneos partilham um único refresh', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: 'abc' } });
    const [a, b] = await Promise.all([refreshAccessToken(), refreshAccessToken()]);
    expect(a).toBe('abc');
    expect(b).toBe('abc');
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe('interceptor de resposta', () => {
  it('renova o token e repete o pedido após um 401', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: 'novo' } });
    const seen = [];
    api.defaults.adapter = async (config) => {
      seen.push(config.headers.Authorization);
      if (seen.length === 1) throw unauthorized(config);
      return ok(config);
    };
    const res = await api.get('/events');
    expect(res.data.ok).toBe(true);
    expect(seen).toEqual([undefined, 'Bearer novo']);
  });

  it('não tenta renovar em pedidos de login', async () => {
    const post = vi.spyOn(axios, 'post');
    api.defaults.adapter = async (config) => {
      throw unauthorized(config);
    };
    await expect(api.post('/auth/login', {})).rejects.toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('avisa a app quando a sessão não pode ser renovada', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('refresh falhou'));
    const lost = vi.fn();
    setOnAuthLost(lost);
    api.defaults.adapter = async (config) => {
      throw unauthorized(config);
    };
    await expect(api.get('/auth/me')).rejects.toBeTruthy();
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it('envia o access token em memória no cabeçalho Authorization', async () => {
    setAccessToken('tok123');
    let header;
    api.defaults.adapter = async (config) => {
      header = config.headers.Authorization;
      return ok(config);
    };
    await api.get('/auth/me');
    expect(header).toBe('Bearer tok123');
  });
});

describe('getErrorMessage', () => {
  const withResponse = (status, error) => ({ response: { status, data: { error } } });
  it('usa a mensagem da API', () => {
    expect(getErrorMessage(withResponse(409, { message: 'Este email já está registado' }))).toBe('Este email já está registado');
  });
  it('acrescenta o primeiro detalhe de validação', () => {
    expect(getErrorMessage(withResponse(400, { message: 'Dados inválidos', details: [{ message: 'Email inválido' }] }))).toBe('Dados inválidos: Email inválido');
  });
  it('distingue falta de ligação de outros erros', () => {
    expect(getErrorMessage({ request: {} })).toMatch(/ligação/);
    expect(getErrorMessage(new Error('x'), 'Falhou')).toBe('Falhou');
  });
});
