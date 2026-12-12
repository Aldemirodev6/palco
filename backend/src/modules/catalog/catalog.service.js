import { notFound } from '../../shared/errors.js';
import { isSessionOnSale, isTierPurchasable } from '../pricing/pricing.rules.js';

const PUBLIC_STATUSES = ['PUBLISHED', 'SALES_CLOSED'];

const cheapest = (tiers, now) => {
  const prices = tiers.filter((t) => isTierPurchasable(t, now)).map((t) => t.priceKz);
  return prices.length ? Math.min(...prices) : null;
};

export function createCatalogService({ prisma }) {
  return {
    listCategories() {
      return prisma.category.findMany({ orderBy: { name: 'asc' } });
    },

    /** Eventos publicados com sessões futuras, ordenados pela próxima sessão. */
    async listEvents({ page, pageSize, q, category, from, to }) {
      const now = new Date();
      const eventWhere = {
        status: 'PUBLISHED',
        company: { isActive: true },
        ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
        ...(category ? { category: { slug: category } } : {}),
      };
      const groups = await prisma.eventSession.groupBy({
        by: ['eventId'],
        where: {
          status: 'SCHEDULED',
          startsAt: { gt: from && from > now ? from : now, ...(to ? { lte: to } : {}) },
          event: eventWhere,
        },
        _min: { startsAt: true },
      });
      groups.sort((a, b) => a._min.startsAt - b._min.startsAt);
      const ids = groups.slice((page - 1) * pageSize, page * pageSize).map((g) => g.eventId);

      const events = await prisma.event.findMany({
        where: { id: { in: ids } },
        include: {
          category: true,
          company: { select: { id: true, name: true, logoUrl: true } },
          sessions: {
            where: { status: 'SCHEDULED', startsAt: { gt: now } },
            orderBy: { startsAt: 'asc' },
            include: { priceTiers: { where: { isActive: true } } },
          },
        },
      });
      const byId = new Map(events.map((e) => [e.id, e]));
      const items = ids.map((id) => byId.get(id)).filter(Boolean).map((e) => {
        const prices = e.sessions.map((s) => cheapest(s.priceTiers, now)).filter((p) => p !== null);
        return {
          id: e.id,
          title: e.title,
          slug: e.slug,
          synopsis: e.synopsis,
          posterUrl: e.posterUrl,
          category: e.category && { name: e.category.name, slug: e.category.slug },
          company: e.company,
          nextSessionAt: e.sessions[0]?.startsAt ?? null,
          fromPriceKz: prices.length ? Math.min(...prices) : null,
          onSale: e.sessions.some((s) => isSessionOnSale(e, s, now)),
        };
      });
      return { items, page, pageSize, total: groups.length };
    },

    async getEvent(id) {
      const now = new Date();
      const event = await prisma.event.findFirst({
        where: { id, status: { in: PUBLIC_STATUSES }, company: { isActive: true } },
        include: {
          category: true,
          company: { select: { id: true, name: true, logoUrl: true, description: true } },
          sessions: {
            where: { status: 'SCHEDULED', startsAt: { gt: now } },
            orderBy: { startsAt: 'asc' },
            include: {
              priceTiers: { where: { isActive: true }, orderBy: { priceKz: 'asc' } },
              room: { include: { venue: true } },
            },
          },
        },
      });
      if (!event) throw notFound('Evento não encontrado');

      return {
        id: event.id,
        title: event.title,
        slug: event.slug,
        synopsis: event.synopsis,
        posterUrl: event.posterUrl,
        status: event.status,
        category: event.category && { name: event.category.name, slug: event.category.slug },
        company: event.company,
        sessions: event.sessions.map((s) => ({
          id: s.id,
          startsAt: s.startsAt,
          endsAt: s.endsAt,
          onSale: isSessionOnSale(event, s, now),
          serviceFeeBps: s.serviceFeeBps,
          numberedSeats: s.room.hasNumberedSeats,
          remaining: s.room.hasNumberedSeats ? undefined : Math.max(s.capacity - s.soldCount, 0),
          venue: { name: s.room.venue.name, address: s.room.venue.address, city: s.room.venue.city },
          room: { name: s.room.name },
          priceTiers: s.priceTiers.map((t) => ({
            id: t.id,
            name: t.name,
            seatType: t.seatType,
            priceKz: t.priceKz,
            isPresale: t.isPresale,
            purchasable: isTierPurchasable(t, now),
            availableUntil: t.availableUntil,
          })),
        })),
      };
    },

    /** Mapa de lugares de uma sessão: livre, reservado temporariamente ou vendido. */
    async getSeatMap(sessionId) {
      const now = new Date();
      const session = await prisma.eventSession.findFirst({
        where: {
          id: sessionId,
          status: 'SCHEDULED',
          event: { status: { in: PUBLIC_STATUSES }, company: { isActive: true } },
        },
        include: { room: true, priceTiers: { where: { isActive: true } }, event: true },
      });
      if (!session) throw notFound('Sessão não encontrada');
      if (!session.room.hasNumberedSeats) {
        return {
          sessionId,
          numberedSeats: false,
          remaining: Math.max(session.capacity - session.soldCount, 0),
          seats: [],
        };
      }

      const [seats, sold, held] = await Promise.all([
        prisma.seat.findMany({
          where: { roomId: session.roomId, isActive: true },
          orderBy: [{ row: 'asc' }, { number: 'asc' }],
        }),
        prisma.ticket.findMany({
          where: { sessionId, status: { not: 'CANCELLED' }, seatId: { not: null } },
          select: { seatId: true },
        }),
        prisma.seatHold.findMany({
          where: { sessionId, releasedAt: null, expiresAt: { gt: now } },
          select: { seatId: true },
        }),
      ]);
      const soldIds = new Set(sold.map((t) => t.seatId));
      const heldIds = new Set(held.map((h) => h.seatId));
      const priceByType = {};
      for (const type of ['NORMAL', 'VIP']) {
        priceByType[type] = cheapest(session.priceTiers.filter((t) => t.seatType === type), now);
      }

      return {
        sessionId,
        numberedSeats: true,
        onSale: isSessionOnSale(session.event, session, now),
        prices: priceByType,
        seats: seats.map((s) => ({
          id: s.id,
          row: s.row,
          number: s.number,
          type: s.type,
          status: soldIds.has(s.id) ? 'SOLD' : heldIds.has(s.id) ? 'HELD' : 'AVAILABLE',
        })),
      };
    },
  };
}
