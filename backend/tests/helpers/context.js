import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { loadEnv } from '../../src/config/env.js';
import { createLogger } from '../../src/config/logger.js';
import { createApp } from '../../src/app.js';
import { hashPassword } from '../../src/shared/password.js';

export const dbTestsEnabled = process.env.RUN_DB_TESTS === '1';
export const PASSWORD = 'Senha1234';
export const tag = () => randomUUID().slice(0, 8);

export async function buildContext() {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  const env = loadEnv();
  const sent = [];
  const mailer = { sendMail: async (mail) => void sent.push(mail) };
  const app = createApp({ env, logger: createLogger({ nodeEnv: 'test' }), prisma, mailer });
  return { app, prisma, env, sent };
}

export const tokenFromMail = (mail) => /token=([\w-]+)/.exec(mail.text)[1];
export const lastMailTo = (ctx, email) => ctx.sent.findLast((m) => m.to === email);

export async function createCompany(ctx) {
  const t = tag();
  return ctx.prisma.company.create({ data: { name: `Companhia ${t}`, slug: `c-${t}` } });
}

export async function createUser(ctx, { role = 'CUSTOMER', companyId = null } = {}) {
  const email = `${tag()}@t.local`;
  const user = await ctx.prisma.user.create({
    data: {
      name: 'Utilizador Teste',
      email,
      role,
      companyId,
      passwordHash: await hashPassword(PASSWORD, 4),
      emailVerifiedAt: new Date(),
    },
  });
  return user;
}

export async function login(ctx, email, password = PASSWORD) {
  const res = await request(ctx.app).post('/api/v1/auth/login').send({ email, password });
  return { res, token: res.body.accessToken, cookie: res.headers['set-cookie']?.[0]?.split(';')[0] };
}

/** Cria utilizador, faz login e devolve { user, token }. */
export async function actor(ctx, opts) {
  const user = await createUser(ctx, opts);
  const { token } = await login(ctx, user.email);
  return { user, token };
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });
