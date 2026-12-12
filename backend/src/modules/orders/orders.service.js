import { randomBytes } from 'node:crypto';
import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { assertCompanyAccess } from '../../shared/permissions.js';
import { calculateTotals, isSessionOnSale, isTierPurchasable, promotionProblem } from '../pricing/pricing.rules.js';

const orderCode = () => `PAL-${randomBytes(4).toString('hex').toUpperCase()}`;

export function createOrdersService({ prisma, env }) {
  return {
    async create(actor, input) {
      const session = await prisma.eventSession.findUnique({
        where: { id: input.sessionId },
        include: { event: true, room: true, priceTiers: { where: { isActive: true } } },
      });
      if (!session || !isSessionOnSale(session.event, session)) throw conflict('Sessão indisponível para venda');
      const now = new Date();
      const holdMinutes = env.SEAT_HOLD_MINUTES;
      const seatIds = input.items.flatMap((item) => item.seatIds ?? []);
      if (new Set(seatIds).size !== seatIds.length) throw badRequest('Um lugar não pode ser selecionado duas vezes');
      if (session.room.hasNumberedSeats && input.items.some((item) => !item.seatIds?.length)) {
        throw badRequest('Selecione os lugares para esta sessão');
      }
      if (!session.room.hasNumberedSeats && input.items.some((item) => item.seatIds?.length)) {
        throw badRequest('Esta sessão usa lotação livre');
      }
      const priced = [];
      let subtotalKz = 0;
      for (const item of input.items) {
        const tier = session.priceTiers.find((entry) => entry.id === item.priceTierId);
        if (!tier || !isTierPurchasable(tier, now)) throw conflict('Escalão indisponível');
        const quantity = item.seatIds?.length ?? item.quantity;
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 8) throw badRequest('Quantidade inválida (máximo 8 por escalão)');
        if (session.room.hasNumberedSeats && item.seatIds.length !== quantity) throw badRequest('A quantidade deve corresponder aos lugares selecionados');
        if (session.room.hasNumberedSeats) {
          const seats = await prisma.seat.findMany({ where: { id: { in: item.seatIds }, roomId: session.roomId, isActive: true } });
          if (seats.length !== quantity || seats.some((seat) => seat.type !== tier.seatType)) throw badRequest('Lugares inválidos para este escalão');
        } else if (tier.seatType) throw badRequest('Escalão inválido para lotação livre');
        if (tier.quota != null && tier.soldCount + quantity > tier.quota) throw conflict('Escalão sem disponibilidade suficiente');
        subtotalKz += tier.priceKz * quantity;
        priced.push({ tier, quantity, seatIds: item.seatIds ?? [] });
      }
      let promotion = null;
      if (input.promotionCode) {
        promotion = await prisma.promotion.findFirst({ where: { companyId: session.event.companyId, code: input.promotionCode.trim().toUpperCase() } });
        if (!promotion || promotionProblem(promotion, { eventId: session.eventId, now })) throw badRequest('Código promocional inválido ou indisponível');
      }
      const totals = calculateTotals({ subtotalKz, promotion, serviceFeeBps: session.serviceFeeBps });
      const expiresAt = new Date(now.getTime() + holdMinutes * 60_000);
      try {
        return await prisma.$transaction(async (tx) => {
          if (seatIds.length) {
            await tx.seatHold.updateMany({ where: { sessionId: session.id, seatId: { in: seatIds }, releasedAt: null, expiresAt: { lte: now } }, data: { releasedAt: now } });
            const activeHolds = await tx.seatHold.findMany({ where: { sessionId: session.id, seatId: { in: seatIds }, releasedAt: null, expiresAt: { gt: now } } });
            const soldSeats = await tx.ticket.findMany({ where: { sessionId: session.id, seatId: { in: seatIds }, status: { not: 'CANCELLED' } } });
            if (activeHolds.length || soldSeats.length) throw conflict('Um ou mais lugares já foram reservados');
          } else {
            const reserved = await tx.orderItem.aggregate({
              where: { order: { sessionId: session.id, status: 'PENDING', expiresAt: { gt: now } }, seatId: null },
              _sum: { quantity: true },
            });
            const requested = priced.reduce((sum, row) => sum + row.quantity, 0);
            if (session.soldCount + (reserved._sum.quantity ?? 0) + requested > session.capacity) throw conflict('Lotação esgotada');
          }
          for (const { tier, quantity } of priced) {
            if (tier.quota == null) continue;
            const reservedTier = await tx.orderItem.aggregate({
              where: { priceTierId: tier.id, order: { status: 'PENDING', expiresAt: { gt: now } } },
              _sum: { quantity: true },
            });
            if (tier.soldCount + (reservedTier._sum.quantity ?? 0) + quantity > tier.quota) throw conflict('Escalão sem disponibilidade suficiente');
          }
          const order = await tx.order.create({
            data: {
              code: orderCode(), companyId: session.event.companyId, sessionId: session.id,
              userId: actor.id, promotionId: promotion?.id, ...totals, expiresAt,
              customerName: input.customerName, customerEmail: input.customerEmail,
              customerPhone: input.customerPhone,
              items: { create: priced.flatMap(({ tier, quantity, seatIds: selected }) =>
                selected.length
                  ? selected.map((seatId) => ({ priceTierId: tier.id, quantity: 1, unitPriceKz: tier.priceKz, seatId }))
                  : [{ priceTierId: tier.id, quantity, unitPriceKz: tier.priceKz }],
              ) },
            }, include: { items: true },
          });
          if (seatIds.length) await tx.seatHold.createMany({ data: seatIds.map((seatId) => ({ sessionId: session.id, seatId, userId: actor.id, orderId: order.id, expiresAt })) });
          if (promotion) await tx.promotion.update({ where: { id: promotion.id }, data: { usedCount: { increment: 1 } } });
          return order;
        }, { isolationLevel: 'Serializable' });
      } catch (error) {
        if (error?.code === 'P2002' || error?.code === 'P2034') throw conflict('A disponibilidade mudou. Atualize o mapa de lugares.');
        throw error;
      }
    },

    async listMine(actor) {
      return prisma.order.findMany({ where: { userId: actor.id }, orderBy: { createdAt: 'desc' }, include: { session: { include: { event: true, room: { include: { venue: true } } } }, items: { include: { priceTier: true, seat: true } }, tickets: true, payments: true } });
    },

    async get(actor, id) {
      const order = await prisma.order.findUnique({ where: { id }, include: { session: { include: { event: true } }, items: { include: { priceTier: true, seat: true } }, tickets: true, payments: true } });
      if (!order) throw notFound('Pedido não encontrado');
      if (order.userId !== actor.id) assertCompanyAccess(actor, order.companyId);
      return order;
    },

    async cancel(actor, id) {
      const order = await this.get(actor, id);
      if (!['PENDING'].includes(order.status)) throw conflict('Só é possível cancelar pedidos pendentes');
      await prisma.$transaction([
        prisma.order.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: new Date() } }),
        prisma.seatHold.updateMany({ where: { orderId: id, releasedAt: null }, data: { releasedAt: new Date() } }),
      ]);
      return { ok: true };
    },
  };
}
