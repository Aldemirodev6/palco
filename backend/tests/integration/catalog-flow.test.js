// Requer PostgreSQL de teste com migrações aplicadas (RUN_DB_TESTS=1).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { dbTestsEnabled, buildContext, tag, createCompany, actor, auth } from '../helpers/context.js';

const FUTURE = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

describe.skipIf(!dbTestsEnabled)('fluxo de catálogo: sala → evento → sessão → preços → publicação', () => {
  let ctx, companyA, companyB, mgrA, mgrB, cashierA, customer, room, event, session;
  const get = (path, who) => request(ctx.app).get(path).set(who ? auth(who.token) : {});
  const send = (method, path, who, body) => request(ctx.app)[method](path).set(auth(who.token)).send(body);

  beforeAll(async () => {
    ctx = await buildContext();
    [companyA, companyB] = [await createCompany(ctx), await createCompany(ctx)];
    mgrA = await actor(ctx, { role: 'EVENT_MANAGER', companyId: companyA.id });
    mgrB = await actor(ctx, { role: 'EVENT_MANAGER', companyId: companyB.id });
    cashierA = await actor(ctx, { role: 'BOX_OFFICE', companyId: companyA.id });
    customer = await actor(ctx, { role: 'CUSTOMER' });
  });
  afterAll(async () => { await ctx?.prisma.$disconnect(); });

  it('gestor cria local, sala e gera o mapa de lugares (A–B VIP, C–D normais)', async () => {
    const venue = (await send('post', '/api/v1/venues', mgrA, { name: `Teatro ${tag()}`, city: 'Luanda' })).body.venue;
    expect(venue.companyId).toBe(companyA.id);

    const created = await send('post', `/api/v1/venues/${venue.id}/rooms`, mgrA, { name: 'Sala 1', capacity: 1 });
    expect(created.status).toBe(201);
    room = created.body.room;

    const gen = await send('post', `/api/v1/rooms/${room.id}/seats/generate`, mgrA, {
      rows: [{ row: 'A', seats: 4, type: 'VIP' }, { row: 'B', seats: 4, type: 'VIP' }, { row: 'C', seats: 6 }, { row: 'D', seats: 6 }],
    });
    expect(gen.status).toBe(201);
    expect(gen.body.created).toBe(20);

    const info = await get(`/api/v1/rooms/${room.id}`, mgrA);
    expect(info.body.room.capacity).toBe(20);
    expect(info.body.room.seatCounts).toEqual({ NORMAL: 12, VIP: 8 });

    const again = await send('post', `/api/v1/rooms/${room.id}/seats/generate`, mgrA, { rows: [{ row: 'A', seats: 2 }] });
    expect(again.status).toBe(409); // já tem lugares e replace não foi pedido
  });

  it('isola companhias: o gestor B não vê nem altera a sala da companhia A', async () => {
    expect((await get(`/api/v1/rooms/${room.id}`, mgrB)).status).toBe(403);
    expect((await send('post', `/api/v1/rooms/${room.id}/seats/generate`, mgrB, { rows: [{ row: 'A', seats: 2 }], replace: true })).status).toBe(403);
  });

  it('bilheteira lê mas não escreve; cliente não acede à gestão', async () => {
    expect((await get(`/api/v1/rooms/${room.id}`, cashierA)).status).toBe(200);
    expect((await send('post', '/api/v1/events', cashierA, { title: 'Peça X' })).status).toBe(403);
    expect((await get('/api/v1/events', customer)).status).toBe(403);
  });

  it('cria evento em rascunho e recusa publicar sem sessão nem preços', async () => {
    const cat = (await get('/api/v1/catalog/categories')).body.categories[0];
    const res = await send('post', '/api/v1/events', mgrA, {
      title: `Espetáculo ${tag()}`, synopsis: 'Teste', ...(cat ? { categoryId: cat.id } : {}),
    });
    expect(res.status).toBe(201);
    event = res.body.event;
    expect(event.status).toBe('DRAFT');

    const publish = await send('post', `/api/v1/events/${event.id}/status`, mgrA, { status: 'PUBLISHED' });
    expect(publish.status).toBe(409);
    expect((await send('post', `/api/v1/events/${event.id}/status`, mgrA, { status: 'SALES_CLOSED' })).status).toBe(409);
  });

  it('cria sessão com a capacidade dos lugares e preços por tipo de lugar', async () => {
    const past = await send('post', `/api/v1/events/${event.id}/sessions`, mgrA, { roomId: room.id, startsAt: '2020-01-01T10:00:00Z' });
    expect(past.status).toBe(400);

    const res = await send('post', `/api/v1/events/${event.id}/sessions`, mgrA, { roomId: room.id, startsAt: FUTURE(10), serviceFeeBps: 300 });
    expect(res.status).toBe(201);
    session = res.body.session;
    expect(session.capacity).toBe(20);

    // sala numerada exige tipo de lugar
    expect((await send('post', `/api/v1/sessions/${session.id}/price-tiers`, mgrA, { name: 'Geral', priceKz: 5000 })).status).toBe(400);
    expect((await send('post', `/api/v1/sessions/${session.id}/price-tiers`, mgrA, { name: 'VIP', seatType: 'VIP', priceKz: 15000 })).status).toBe(201);
    expect((await send('post', `/api/v1/sessions/${session.id}/price-tiers`, mgrA, { name: 'Normal', seatType: 'NORMAL', priceKz: 8000 })).status).toBe(201);
    expect((await send('post', `/api/v1/sessions/${session.id}/price-tiers`, mgrA, { name: 'X', seatType: 'VIP', priceKz: 1.5 })).status).toBe(400);
  });

  it('não mostra no catálogo público enquanto for rascunho', async () => {
    expect((await get(`/api/v1/catalog/events/${event.id}`)).status).toBe(404);
  });

  it('publica e aparece no catálogo com preço mínimo e estado de venda', async () => {
    const pub = await send('post', `/api/v1/events/${event.id}/status`, mgrA, { status: 'PUBLISHED' });
    expect(pub.status).toBe(200);

    const list = await get('/api/v1/catalog/events?pageSize=100');
    const item = list.body.items.find((e) => e.id === event.id);
    expect(item).toMatchObject({ fromPriceKz: 8000, onSale: true });

    const detail = await get(`/api/v1/catalog/events/${event.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.event.sessions[0].priceTiers.map((t) => t.priceKz)).toEqual([8000, 15000]);
    expect(JSON.stringify(detail.body)).not.toMatch(/companyId|passwordHash/);
  });

  it('mapa de lugares público: 20 livres, com preços por tipo', async () => {
    const res = await get(`/api/v1/catalog/sessions/${session.id}/seats`);
    expect(res.status).toBe(200);
    expect(res.body.seats).toHaveLength(20);
    expect(res.body.seats.every((s) => s.status === 'AVAILABLE')).toBe(true);
    expect(res.body.prices).toEqual({ NORMAL: 8000, VIP: 15000 });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('reflete lugares reservados e vendidos no mapa', async () => {
    const seats = (await get(`/api/v1/rooms/${room.id}/seats`, mgrA)).body.seats;
    await ctx.prisma.seatHold.create({
      data: { sessionId: session.id, seatId: seats[0].id, expiresAt: new Date(Date.now() + 600_000) },
    });
    const map = (await get(`/api/v1/catalog/sessions/${session.id}/seats`)).body;
    expect(map.seats.find((s) => s.id === seats[0].id).status).toBe('HELD');
    expect(map.seats.filter((s) => s.status === 'AVAILABLE')).toHaveLength(19);
  });

  it('com reservas, não deixa regenerar lugares, voltar a rascunho nem eliminar o evento', async () => {
    expect((await send('post', `/api/v1/rooms/${room.id}/seats/generate`, mgrA, { rows: [{ row: 'A', seats: 2 }], replace: true })).status).toBe(409);
    expect((await send('post', `/api/v1/events/${event.id}/status`, mgrA, { status: 'DRAFT' })).status).toBe(409);
    expect((await send('delete', `/api/v1/events/${event.id}`, mgrA)).status).toBe(409);
    expect((await send('delete', `/api/v1/sessions/${session.id}`, mgrA)).status).toBe(409);
  });

  it('encerra vendas: o evento sai da listagem mas o detalhe indica que não está à venda', async () => {
    expect((await send('post', `/api/v1/events/${event.id}/status`, mgrA, { status: 'SALES_CLOSED' })).status).toBe(200);
    const list = await get('/api/v1/catalog/events?pageSize=100');
    expect(list.body.items.find((e) => e.id === event.id)).toBeUndefined();
    const detail = await get(`/api/v1/catalog/events/${event.id}`);
    expect(detail.body.event.sessions[0].onSale).toBe(false);
  });

  it('arquiva e deixa de aceitar edições', async () => {
    expect((await send('post', `/api/v1/events/${event.id}/status`, mgrA, { status: 'ARCHIVED' })).status).toBe(200);
    expect((await send('patch', `/api/v1/events/${event.id}`, mgrA, { title: 'Novo título' })).status).toBe(409);
    expect((await get(`/api/v1/catalog/events/${event.id}`)).status).toBe(404);
  });

  it('elimina um evento sem vendas e as suas sessões', async () => {
    const ev = (await send('post', '/api/v1/events', mgrA, { title: `Descartável ${tag()}` })).body.event;
    await send('post', `/api/v1/events/${ev.id}/sessions`, mgrA, { roomId: room.id, startsAt: FUTURE(5) });
    expect((await send('delete', `/api/v1/events/${ev.id}`, mgrA)).status).toBe(204);
    expect((await get(`/api/v1/events/${ev.id}`, mgrA)).status).toBe(404);
  });

  it('promoções: código normalizado, único por companhia, percentagem limitada', async () => {
    const code = `NAT${tag()}`.toUpperCase();
    expect((await send('post', '/api/v1/promotions', mgrA, { code: code.toLowerCase(), type: 'PERCENT', value: 10 })).body.promotion.code).toBe(code);
    expect((await send('post', '/api/v1/promotions', mgrA, { code, type: 'PERCENT', value: 10 })).status).toBe(409);
    expect((await send('post', '/api/v1/promotions', mgrA, { code: `X${tag()}`, type: 'PERCENT', value: 150 })).status).toBe(400);
    const list = await get('/api/v1/promotions', mgrB);
    expect(list.body.items.find((p) => p.code === code)).toBeUndefined(); // outra companhia não vê
  });
});
