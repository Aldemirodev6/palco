import { randomBytes } from 'node:crypto';
import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { assertCompanyAccess } from '../../shared/permissions.js';
import { createTicketCode, signTicketCode } from '../../shared/qr.js';
import { isSessionOnSale } from '../pricing/pricing.rules.js';

export function createBoxOfficeService({ prisma, env }) {
  async function registerFor(actor, id) {
    const register = await prisma.cashRegister.findUnique({ where: { id } });
    if (!register) throw notFound('Caixa não encontrado');
    assertCompanyAccess(actor, register.companyId);
    if (actor.role !== 'ADMIN' && register.userId !== actor.id) throw conflict('Este caixa pertence a outro funcionário');
    return register;
  }
  return {
    async current(actor) {
      if (!actor.companyId && actor.role !== 'ADMIN') throw badRequest('Utilizador sem companhia');
      return prisma.cashRegister.findFirst({ where: { status: 'OPEN', userId: actor.id, ...(actor.role === 'ADMIN' && !actor.companyId ? {} : { companyId: actor.companyId }) }, include: { company: true } });
    },
    async open(actor, { openingFloatKz, notes, requestedCompanyId }) {
      const companyId = actor.role === 'ADMIN' ? requestedCompanyId : actor.companyId;
      if (!companyId) throw badRequest('Selecione uma companhia para abrir a caixa');
      try {
        return await prisma.cashRegister.create({ data: { companyId, userId: actor.id, openingFloatKz, notes } });
      } catch (error) {
        if (error?.code === 'P2002') throw conflict('Já existe uma caixa aberta para este funcionário');
        throw error;
      }
    },
    async close(actor, id, { countedKz, notes }) {
      const register = await registerFor(actor, id);
      if (register.status !== 'OPEN') throw conflict('A caixa já está fechada');
      const cashPayments = await prisma.payment.aggregate({ where: { status: 'CONFIRMED', method: 'CASH', order: { cashRegisterId: id } }, _sum: { amountKz: true } });
      const expectedKz = register.openingFloatKz + (cashPayments._sum.amountKz ?? 0);
      return prisma.cashRegister.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date(), expectedKz, countedKz, notes: notes ?? register.notes } });
    },
    async sell(actor, { sessionId, items, customerName, customerEmail, method = 'CASH' }) {
      const register = await prisma.cashRegister.findFirst({ where: { userId: actor.id, companyId: actor.companyId, status: 'OPEN' } });
      if (!register) throw conflict('Abra a caixa antes de registar uma venda');
      if (!['CASH', 'POS_TERMINAL'].includes(method)) throw badRequest('Método presencial inválido');
      const session = await prisma.eventSession.findUnique({ where: { id: sessionId }, include: { event: true, priceTiers: true, room: true } });
      if (!session || session.event.companyId !== register.companyId || !isSessionOnSale(session.event, session)) throw notFound('Sessão indisponível');
      const rows = [];
      let subtotalKz = 0;
      for (const line of items) {
        const tier = session.priceTiers.find((entry) => entry.id === line.priceTierId && entry.isActive);
        if (!tier || (tier.quota != null && tier.soldCount + line.quantity > tier.quota)) throw conflict('Escalão sem disponibilidade');
        const seatIds = line.seatIds ?? [];
        if (session.room.hasNumberedSeats && seatIds.length !== line.quantity) throw badRequest('Selecione um lugar por ingresso');
        rows.push({ tier, seatIds, quantity: line.quantity });
        subtotalKz += tier.priceKz * line.quantity;
      }
      const totalKz = subtotalKz + Math.round(subtotalKz * session.serviceFeeBps / 10_000);
      return prisma.$transaction(async (tx) => {
        const seatIds = rows.flatMap((row) => row.seatIds);
        if (new Set(seatIds).size !== seatIds.length) throw badRequest('Lugar duplicado');
        if (seatIds.length) {
          const seats = await tx.seat.findMany({ where: { id: { in: seatIds }, roomId: session.roomId, isActive: true } });
          const tickets = await tx.ticket.findMany({ where: { sessionId, seatId: { in: seatIds }, status: { not: 'CANCELLED' } } });
          const holds = await tx.seatHold.findMany({ where: { sessionId, seatId: { in: seatIds }, releasedAt: null, expiresAt: { gt: new Date() } } });
          if (seats.length !== seatIds.length || tickets.length || holds.length) throw conflict('Um ou mais lugares não estão livres');
        } else {
          const requested = rows.reduce((sum, row) => sum + row.quantity, 0);
          const pending = await tx.orderItem.aggregate({ where: { order: { sessionId, status: 'PENDING', expiresAt: { gt: new Date() } }, seatId: null }, _sum: { quantity: true } });
          if (session.soldCount + (pending._sum.quantity ?? 0) + requested > session.capacity) throw conflict('Lotação esgotada');
        }
        const order = await tx.order.create({ data: {
          code: `PAL-${randomBytes(4).toString('hex').toUpperCase()}`, companyId: register.companyId,
          sessionId, createdById: actor.id, cashRegisterId: register.id, channel: 'BOX_OFFICE', status: 'ISSUED',
          subtotalKz, feeKz: totalKz - subtotalKz, totalKz, customerName, customerEmail, paidAt: new Date(),
          items: { create: rows.flatMap(({ tier, seatIds: selected, quantity }) => selected.length
            ? selected.map((seatId) => ({ priceTierId: tier.id, seatId, quantity: 1, unitPriceKz: tier.priceKz }))
            : [{ priceTierId: tier.id, quantity, unitPriceKz: tier.priceKz }]) },
        }, include: { items: true } });
        await tx.payment.create({ data: { orderId: order.id, method, status: 'CONFIRMED', amountKz: totalKz, provider: 'box-office', idempotencyKey: randomBytes(20).toString('hex'), receivedById: actor.id, confirmedAt: new Date() } });
        const tickets = [];
        for (const item of order.items) {
          for (let n = 0; n < item.quantity; n += 1) {
            const code = createTicketCode();
            const ticket = await tx.ticket.create({ data: { code, orderId: order.id, orderItemId: item.id, sessionId, seatId: item.seatId, priceTierId: item.priceTierId, holderName: customerName } });
            tickets.push({ ...ticket, qrToken: signTicketCode(code, env.QR_HMAC_SECRET) });
          }
          await tx.priceTier.update({ where: { id: item.priceTierId }, data: { soldCount: { increment: item.quantity } } });
        }
        await tx.eventSession.update({ where: { id: sessionId }, data: { soldCount: { increment: rows.filter((row) => row.seatIds.length === 0).reduce((sum, row) => sum + row.quantity, 0) } } });
        return { order, tickets };
      }, { isolationLevel: 'Serializable' });
    },
  };
}
