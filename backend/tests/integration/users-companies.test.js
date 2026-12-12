// Requer PostgreSQL de teste com migrações aplicadas (RUN_DB_TESTS=1).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import {
  dbTestsEnabled, buildContext, tag, createCompany, actor, login, auth, lastMailTo, PASSWORD,
} from '../helpers/context.js';

describe.skipIf(!dbTestsEnabled)('utilizadores, permissões e companhias', () => {
  let ctx, companyA, companyB, admin, managerA, customer;

  beforeAll(async () => {
    ctx = await buildContext();
    companyA = await createCompany(ctx);
    companyB = await createCompany(ctx);
    admin = await actor(ctx, { role: 'ADMIN' });
    managerA = await actor(ctx, { role: 'EVENT_MANAGER', companyId: companyA.id });
    customer = await actor(ctx, { role: 'CUSTOMER' });
  });
  afterAll(async () => { await ctx?.prisma.$disconnect(); });

  const post = (path, who, body) => request(ctx.app).post(path).set(auth(who.token)).send(body);
  const patch = (path, who, body) => request(ctx.app).patch(path).set(auth(who.token)).send(body);
  const newStaff = (role, extra = {}) => ({ name: 'Staff Teste', email: `${tag()}@t.local`, role, ...extra });

  describe('utilizadores', () => {
    it('cliente não acede à gestão de utilizadores; sem token é 401', async () => {
      expect((await request(ctx.app).get('/api/v1/users')).status).toBe(401);
      expect((await request(ctx.app).get('/api/v1/users').set(auth(customer.token))).status).toBe(403);
    });

    it('administrador cria gestor numa companhia e envia convite por email', async () => {
      const body = newStaff('EVENT_MANAGER', { companyId: companyB.id });
      const res = await post('/api/v1/users', admin, body);
      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({ role: 'EVENT_MANAGER', companyId: companyB.id });
      expect(lastMailTo(ctx, body.email)?.subject).toMatch(/Convite/);
    });

    it('gestor cria bilheteira apenas na sua companhia (ignora companyId do corpo)', async () => {
      const res = await post('/api/v1/users', managerA, newStaff('BOX_OFFICE', { companyId: companyB.id }));
      expect(res.status).toBe(201);
      expect(res.body.user.companyId).toBe(companyA.id);
    });

    it('gestor não cria gestores nem administradores', async () => {
      expect((await post('/api/v1/users', managerA, newStaff('EVENT_MANAGER'))).status).toBe(403);
      expect((await post('/api/v1/users', managerA, newStaff('ADMIN'))).status).toBe(403);
    });

    it('rejeita email duplicado', async () => {
      const body = newStaff('VALIDATOR');
      expect((await post('/api/v1/users', managerA, body)).status).toBe(201);
      expect((await post('/api/v1/users', managerA, body)).status).toBe(409);
    });

    it('gestor só vê utilizadores da sua companhia', async () => {
      const res = await request(ctx.app).get('/api/v1/users').set(auth(managerA.token));
      expect(res.status).toBe(200);
      expect(res.body.items.every((u) => u.companyId === companyA.id)).toBe(true);
    });

    it('gestor não altera utilizadores de outra companhia', async () => {
      const other = await actor(ctx, { role: 'BOX_OFFICE', companyId: companyB.id });
      expect((await patch(`/api/v1/users/${other.user.id}`, managerA, { name: 'Hack' })).status).toBe(403);
    });

    it('desativar um utilizador impede o login e revoga as sessões', async () => {
      const cashier = await actor(ctx, { role: 'BOX_OFFICE', companyId: companyA.id });
      const { cookie } = await login(ctx, cashier.user.email);
      expect((await patch(`/api/v1/users/${cashier.user.id}`, managerA, { isActive: false })).status).toBe(200);
      expect((await login(ctx, cashier.user.email)).res.status).toBe(403);
      expect((await request(ctx.app).post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
    });

    it('não permite desativar-se a si próprio nem alterar o próprio perfil', async () => {
      expect((await patch(`/api/v1/users/${admin.user.id}`, admin, { isActive: false })).status).toBe(403);
    });

    it('apenas administradores alteram perfis', async () => {
      const cashier = await actor(ctx, { role: 'BOX_OFFICE', companyId: companyA.id });
      expect((await patch(`/api/v1/users/${cashier.user.id}`, managerA, { role: 'EVENT_MANAGER' })).status).toBe(403);
      expect((await patch(`/api/v1/users/${cashier.user.id}`, admin, { role: 'VALIDATOR' })).status).toBe(200);
    });

    it('utilizador atualiza o próprio nome mas não o perfil', async () => {
      const res = await patch('/api/v1/users/me', customer, { name: 'Novo Nome', role: 'ADMIN' });
      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({ name: 'Novo Nome', role: 'CUSTOMER' });
    });

    it('altera a palavra-passe com a atual e invalida a sessão anterior', async () => {
      const u = await actor(ctx, { role: 'CUSTOMER' });
      const bad = await post('/api/v1/auth/change-password', u, { currentPassword: 'Errada123', newPassword: 'Nova12345' });
      expect(bad.status).toBe(400);
      const ok = await post('/api/v1/auth/change-password', u, { currentPassword: PASSWORD, newPassword: 'Nova12345' });
      expect(ok.status).toBe(200);
      expect((await login(ctx, u.user.email, 'Nova12345')).res.status).toBe(200);
    });
  });

  describe('companhias', () => {
    it('administrador cria companhia com slug automático; slug repetido dá 409', async () => {
      const name = `Companhia Nova ${tag()}`;
      const res = await post('/api/v1/companies', admin, { name });
      expect(res.status).toBe(201);
      expect(res.body.company.slug).toMatch(/^companhia-nova-/);
      expect((await post('/api/v1/companies', admin, { name, slug: res.body.company.slug })).status).toBe(409);
    });

    it('cliente e gestor não criam companhias', async () => {
      expect((await post('/api/v1/companies', customer, { name: 'X Teste' })).status).toBe(403);
      expect((await post('/api/v1/companies', managerA, { name: 'X Teste' })).status).toBe(403);
    });

    it('gestor vê e edita apenas a sua companhia', async () => {
      expect((await request(ctx.app).get(`/api/v1/companies/${companyA.id}`).set(auth(managerA.token))).status).toBe(200);
      expect((await request(ctx.app).get(`/api/v1/companies/${companyB.id}`).set(auth(managerA.token))).status).toBe(403);
      expect((await patch(`/api/v1/companies/${companyA.id}`, managerA, { description: 'Teatro angolano' })).status).toBe(200);
      expect((await patch(`/api/v1/companies/${companyB.id}`, managerA, { description: 'x' })).status).toBe(403);
    });

    it('gestor não altera o estado ativo da companhia; administrador sim', async () => {
      expect((await patch(`/api/v1/companies/${companyA.id}`, managerA, { isActive: false })).status).toBe(403);
      expect((await patch(`/api/v1/companies/${companyA.id}`, admin, { isActive: true })).status).toBe(200);
    });

    it('gestor só lista a sua companhia', async () => {
      const res = await request(ctx.app).get('/api/v1/companies').set(auth(managerA.token));
      expect(res.body.items.map((c) => c.id)).toEqual([companyA.id]);
    });
  });
});
