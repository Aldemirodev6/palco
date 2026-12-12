// Testes de integridade contra PostgreSQL real. Só correm com RUN_DB_TESTS=1
// (npm run db:test:up && migrações aplicadas à BD de teste). Ver docs/modelo-de-dados.md.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';

const enabled = process.env.RUN_DB_TESTS === '1';

describe.skipIf(!enabled)('restrições de integridade na base de dados', () => {
  let prisma;
  let ctx;

  beforeAll(async () => {
    const { PrismaClient } = await import('@prisma/client');
    prisma = new PrismaClient();
    const tag = randomUUID().slice(0, 8);

    const company = await prisma.company.create({ data: { name: `T ${tag}`, slug: `t-${tag}` } });
    const user = await prisma.user.create({
      data: { email: `${tag}@t.local`, name: 'T', passwordHash: 'x', role: 'CUSTOMER' },
    });
    const venue = await prisma.venue.create({ data: { companyId: company.id, name: 'V' } });
    const room = await prisma.room.create({ data: { venueId: venue.id, name: 'R', capacity: 2 } });
    const seatA = await prisma.seat.create({ data: { roomId: room.id, row: 'A', number: 1 } });
    const seatB = await prisma.seat.create({ data: { roomId: room.id, row: 'A', number: 2 } });
    const event = await prisma.event.create({
      data: { companyId: company.id, title: 'E', slug: `e-${tag}` },
    });
    const session = await prisma.eventSession.create({
      data: { eventId: event.id, roomId: room.id, startsAt: new Date(), capacity: 2 },
    });
    const tier = await prisma.priceTier.create({
      data: { sessionId: session.id, name: 'Normal', seatType: 'NORMAL', priceKz: 1000 },
    });
    const order = await prisma.order.create({
      data: {
        code: `PAL-${tag}`,
        companyId: company.id,
        sessionId: session.id,
        userId: user.id,
        subtotalKz: 1000,
        totalKz: 1000,
      },
    });
    const item = await prisma.orderItem.create({
      data: { orderId: order.id, priceTierId: tier.id, seatId: seatA.id, unitPriceKz: 1000 },
    });
    ctx = { tag, session, tier, order, item, seatA, seatB };
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const ticket = (seatId, status = 'VALID') =>
    prisma.ticket.create({
      data: {
        code: randomUUID(),
        orderId: ctx.order.id,
        orderItemId: ctx.item.id,
        sessionId: ctx.session.id,
        seatId,
        priceTierId: ctx.tier.id,
        status,
      },
    });

  it('impede duas reservas ativas do mesmo lugar', async () => {
    const hold = () =>
      prisma.seatHold.create({
        data: {
          sessionId: ctx.session.id,
          seatId: ctx.seatA.id,
          expiresAt: new Date(Date.now() + 600_000),
        },
      });
    const first = await hold();
    await expect(hold()).rejects.toThrow();
    await prisma.seatHold.update({ where: { id: first.id }, data: { releasedAt: new Date() } });
    await expect(hold()).resolves.toBeTruthy(); // lugar libertado pode ser reservado de novo
  });

  it('só um de dois ingressos simultâneos para o mesmo lugar é criado', async () => {
    const results = await Promise.allSettled([ticket(ctx.seatB.id), ticket(ctx.seatB.id)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('um ingresso cancelado liberta o lugar', async () => {
    await prisma.ticket.updateMany({
      where: { sessionId: ctx.session.id, seatId: ctx.seatB.id },
      data: { status: 'CANCELLED' },
    });
    await expect(ticket(ctx.seatB.id)).resolves.toBeTruthy();
  });

  it('impede vender acima da capacidade', async () => {
    await expect(
      prisma.eventSession.update({ where: { id: ctx.session.id }, data: { soldCount: 3 } }),
    ).rejects.toThrow();
  });

  it('impede dois pagamentos confirmados para o mesmo pedido', async () => {
    const pay = (status) =>
      prisma.payment.create({
        data: {
          orderId: ctx.order.id,
          method: 'MULTICAIXA_EXPRESS',
          status,
          amountKz: 1000,
          idempotencyKey: randomUUID(),
        },
      });
    await expect(pay('FAILED')).resolves.toBeTruthy();
    await expect(pay('CONFIRMED')).resolves.toBeTruthy();
    await expect(pay('CONFIRMED')).rejects.toThrow();
  });

  it('rejeita pedidos com total incoerente', async () => {
    await expect(
      prisma.order.create({
        data: {
          code: `BAD-${ctx.tag}`,
          companyId: (await prisma.event.findFirst({ where: { slug: `e-${ctx.tag}` } })).companyId,
          sessionId: ctx.session.id,
          subtotalKz: 1000,
          totalKz: 5,
        },
      }),
    ).rejects.toThrow();
  });
});
