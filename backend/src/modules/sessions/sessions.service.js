import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { assertCompanyAccess } from '../../shared/permissions.js';

export function createSessionsService({ prisma }) {
  async function eventOr404(actor, eventId) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw notFound('Evento não encontrado');
    assertCompanyAccess(actor, event.companyId);
    return event;
  }
  async function sessionOr404(actor, id) {
    const session = await prisma.eventSession.findUnique({
      where: { id },
      include: { event: true, room: true },
    });
    if (!session) throw notFound('Sessão não encontrada');
    assertCompanyAccess(actor, session.event.companyId);
    return session;
  }
  async function tierOr404(actor, id) {
    const tier = await prisma.priceTier.findUnique({
      where: { id },
      include: { session: { include: { event: true } } },
    });
    if (!tier) throw notFound('Escalão de preço não encontrado');
    assertCompanyAccess(actor, tier.session.event.companyId);
    return tier;
  }
  const hasSales = async (sessionId) =>
    (await prisma.order.count({ where: { sessionId } })) +
    (await prisma.ticket.count({ where: { sessionId } })) +
    (await prisma.seatHold.count({ where: { sessionId } })) > 0;

  return {
    async listForEvent(actor, eventId) {
      await eventOr404(actor, eventId);
      return prisma.eventSession.findMany({
        where: { eventId },
        orderBy: { startsAt: 'asc' },
        include: { room: { include: { venue: true } }, priceTiers: { orderBy: { priceKz: 'asc' } } },
      });
    },

    async create(actor, eventId, data) {
      const event = await eventOr404(actor, eventId);
      if (event.status === 'ARCHIVED') throw conflict('Eventos arquivados não aceitam novas sessões');
      if (data.startsAt <= new Date()) throw badRequest('A sessão deve começar no futuro');

      const room = await prisma.room.findUnique({ where: { id: data.roomId }, include: { venue: true } });
      if (!room || room.venue.companyId !== event.companyId) throw badRequest('Sala inválida');

      let capacity = room.capacity;
      if (room.hasNumberedSeats) {
        if (data.capacity !== undefined) throw badRequest('Salas numeradas usam a capacidade dos lugares');
        capacity = await prisma.seat.count({ where: { roomId: room.id, isActive: true } });
      } else if (data.capacity !== undefined) {
        if (data.capacity > room.capacity) throw badRequest('A capacidade excede a da sala');
        capacity = data.capacity;
      }
      if (capacity < 1) throw badRequest('A sala não tem lugares disponíveis. Crie primeiro o mapa de lugares');

      return prisma.eventSession.create({
        data: {
          eventId,
          roomId: room.id,
          startsAt: data.startsAt,
          endsAt: data.endsAt,
          capacity,
          serviceFeeBps: data.serviceFeeBps,
        },
      });
    },

    async update(actor, id, data) {
      const session = await sessionOr404(actor, id);
      if (session.status === 'FINISHED') throw conflict('Sessão já terminada');
      const startsAt = data.startsAt ?? session.startsAt;
      const endsAt = data.endsAt !== undefined ? data.endsAt : session.endsAt;
      if (data.startsAt && data.startsAt <= new Date()) throw badRequest('A sessão deve começar no futuro');
      if (endsAt && endsAt <= startsAt) throw badRequest('O fim deve ser depois do início');
      return prisma.eventSession.update({ where: { id }, data });
    },

    async remove(actor, id) {
      await sessionOr404(actor, id);
      if (await hasSales(id)) throw conflict('A sessão tem reservas ou vendas. Cancele-a em vez de eliminar');
      await prisma.eventSession.delete({ where: { id } });
    },

    async listTiers(actor, sessionId) {
      await sessionOr404(actor, sessionId);
      return prisma.priceTier.findMany({ where: { sessionId }, orderBy: { priceKz: 'asc' } });
    },

    async createTier(actor, sessionId, data) {
      const session = await sessionOr404(actor, sessionId);
      const numbered = session.room.hasNumberedSeats;
      if (numbered && !data.seatType) throw badRequest('Indique o tipo de lugar (NORMAL ou VIP)');
      if (!numbered && data.seatType) throw badRequest('Salas sem lugares numerados não usam tipo de lugar');
      if (data.quota != null && data.quota > session.capacity) throw badRequest('A quota excede a capacidade da sessão');
      return prisma.priceTier.create({ data: { sessionId, ...data } });
    },

    async updateTier(actor, id, data) {
      const tier = await tierOr404(actor, id);
      const from = data.availableFrom !== undefined ? data.availableFrom : tier.availableFrom;
      const until = data.availableUntil !== undefined ? data.availableUntil : tier.availableUntil;
      if (from && until && until <= from) throw badRequest('O fim da disponibilidade deve ser depois do início');
      if (data.quota != null && data.quota < tier.soldCount) throw badRequest('A quota não pode ser inferior aos ingressos já vendidos');
      return prisma.priceTier.update({ where: { id }, data });
    },

    async removeTier(actor, id) {
      await tierOr404(actor, id);
      if ((await prisma.orderItem.count({ where: { priceTierId: id } })) > 0) {
        throw conflict('Este escalão já foi usado em pedidos. Desative-o em vez de eliminar');
      }
      await prisma.priceTier.delete({ where: { id } });
    },
  };
}
