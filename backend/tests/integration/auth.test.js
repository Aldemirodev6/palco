// Requer PostgreSQL de teste com migrações aplicadas (RUN_DB_TESTS=1).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import {
  dbTestsEnabled, buildContext, tag, createUser, login, auth, PASSWORD, lastMailTo, tokenFromMail,
} from '../helpers/context.js';

describe.skipIf(!dbTestsEnabled)('autenticação', () => {
  let ctx;
  beforeAll(async () => { ctx = await buildContext(); });
  afterAll(async () => { await ctx?.prisma.$disconnect(); });
  const api = (path) => `/api/v1/auth${path}`;

  it('regista um cliente, esconde a palavra-passe e envia email de verificação', async () => {
    const email = `${tag()}@t.local`;
    const res = await request(ctx.app).post(api('/register')).send({ name: 'Ana Teste', email, password: PASSWORD, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER'); // o campo role enviado é ignorado
    expect(res.body.user.emailVerified).toBe(false);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password"/);
    expect(lastMailTo(ctx, email)).toBeTruthy();

    const dup = await request(ctx.app).post(api('/register')).send({ name: 'Ana', email, password: PASSWORD });
    expect(dup.status).toBe(409);
  });

  it('rejeita palavra-passe fraca', async () => {
    const res = await request(ctx.app).post(api('/register')).send({ name: 'Ana', email: `${tag()}@t.local`, password: 'fraca' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('verifica o email uma única vez', async () => {
    const email = `${tag()}@t.local`;
    await request(ctx.app).post(api('/register')).send({ name: 'Ana', email, password: PASSWORD });
    const token = tokenFromMail(lastMailTo(ctx, email));
    expect((await request(ctx.app).post(api('/verify-email')).send({ token })).status).toBe(204);
    expect((await request(ctx.app).post(api('/verify-email')).send({ token })).status).toBe(400);
    const { token: access } = await login(ctx, email);
    const me = await request(ctx.app).get(api('/me')).set(auth(access));
    expect(me.body.user.emailVerified).toBe(true);
  });

  it('login devolve access token e cookie httpOnly; erros não revelam se o email existe', async () => {
    const user = await createUser(ctx);
    const { res } = await login(ctx, user.email);
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/palco_rt=.*HttpOnly/i);
    expect(res.body.refreshToken).toBeUndefined();

    const wrong = await login(ctx, user.email, 'Errada123');
    const unknown = await login(ctx, `${tag()}@t.local`, 'Errada123');
    expect(wrong.res.status).toBe(401);
    expect(unknown.res.status).toBe(401);
    expect(wrong.res.body.error.code).toBe(unknown.res.body.error.code);
  });

  it('bloqueia a conta após tentativas falhadas (força bruta)', async () => {
    const user = await createUser(ctx);
    for (let i = 0; i < ctx.env.LOGIN_MAX_ATTEMPTS; i++) {
      expect((await login(ctx, user.email, 'Errada123')).res.status).toBe(401);
    }
    const locked = await login(ctx, user.email); // mesmo com a palavra-passe certa
    expect(locked.res.status).toBe(429);
    expect(locked.res.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('rotaciona o refresh token e revoga a sessão se for reutilizado', async () => {
    const user = await createUser(ctx);
    const { cookie: c1 } = await login(ctx, user.email);
    const r1 = await request(ctx.app).post(api('/refresh')).set('Cookie', c1);
    expect(r1.status).toBe(200);
    const c2 = r1.headers['set-cookie'][0].split(';')[0];
    expect(c2).not.toBe(c1);

    const reuse = await request(ctx.app).post(api('/refresh')).set('Cookie', c1);
    expect(reuse.status).toBe(401);
    const afterTheft = await request(ctx.app).post(api('/refresh')).set('Cookie', c2);
    expect(afterTheft.status).toBe(401); // reutilização revoga todas as sessões
  });

  it('logout invalida o refresh token', async () => {
    const user = await createUser(ctx);
    const { cookie } = await login(ctx, user.email);
    expect((await request(ctx.app).post(api('/logout')).set('Cookie', cookie)).status).toBe(204);
    expect((await request(ctx.app).post(api('/refresh')).set('Cookie', cookie)).status).toBe(401);
  });

  it('recupera a palavra-passe, revoga sessões e impede reutilização do link', async () => {
    const user = await createUser(ctx);
    const { cookie } = await login(ctx, user.email);
    const unknown = await request(ctx.app).post(api('/forgot-password')).send({ email: `${tag()}@t.local` });
    expect(unknown.status).toBe(200); // resposta igual para emails inexistentes

    await request(ctx.app).post(api('/forgot-password')).send({ email: user.email });
    const token = tokenFromMail(lastMailTo(ctx, user.email));
    const reset = await request(ctx.app).post(api('/reset-password')).send({ token, password: 'Nova12345' });
    expect(reset.status).toBe(204);
    expect((await request(ctx.app).post(api('/reset-password')).send({ token, password: 'Outra12345' })).status).toBe(400);
    expect((await request(ctx.app).post(api('/refresh')).set('Cookie', cookie)).status).toBe(401);
    expect((await login(ctx, user.email, 'Nova12345')).res.status).toBe(200);
  });

  it('lista e revoga sessões do próprio utilizador', async () => {
    const user = await createUser(ctx);
    const { token } = await login(ctx, user.email);
    await login(ctx, user.email);
    const list = await request(ctx.app).get(api('/sessions')).set(auth(token));
    expect(list.body.sessions.length).toBeGreaterThanOrEqual(2);
    const del = await request(ctx.app).delete(api(`/sessions/${list.body.sessions[0].id}`)).set(auth(token));
    expect(del.status).toBe(204);
  });

  it('protege rotas: sem token ou com token adulterado devolve 401', async () => {
    expect((await request(ctx.app).get(api('/me'))).status).toBe(401);
    const user = await createUser(ctx);
    const { token } = await login(ctx, user.email);
    expect((await request(ctx.app).get(api('/me')).set(auth(`${token}x`))).status).toBe(401);
  });
});
