import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { isUniqueViolation } from '../../shared/http.js';
import { assertCompanyAccess, companyFilter, resolveCompanyId } from '../../shared/permissions.js';

export function createVenuesService({ prisma }) {
  async function venueOr404(actor, id) {
    const venue = await prisma.venue.findUnique({ where: { id } });
    if (!venue) throw notFound('Local não encontrado');
    assertCompanyAccess(actor, venue.companyId);
    return venue;
  }
  async function roomOr404(actor, id) {
    const room = await prisma.room.findUnique({ where: { id }, include: { venue: true } });
    if (!room) throw notFound('Sala não encontrada');
    assertCompanyAccess(actor, room.venue.companyId);
    return room;
  }
  const seatsInUse = async (roomId) =>
    (await prisma.ticket.count({ where: { seat: { roomId } } })) +
    (await prisma.seatHold.count({ where: { seat: { roomId } } })) +
    (await prisma.orderItem.count({ where: { seat: { roomId } } }));

  return {
    async listVenues(actor, { page, pageSize, companyId, q }) {
      const where = {
        ...companyFilter(actor, companyId),
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      };
      const [total, items] = await Promise.all([
        prisma.venue.count({ where }),
        prisma.venue.findMany({
          where,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: { _count: { select: { rooms: true } } },
        }),
      ]);
      return { items, page, pageSize, total };
    },

    createVenue(actor, data) {
      const companyId = resolveCompanyId(actor, data.companyId);
      return prisma.venue.create({
        data: { companyId, name: data.name, address: data.address, city: data.city },
      });
    },

    async getVenue(actor, id) {
      await venueOr404(actor, id);
      return prisma.venue.findUnique({ where: { id }, include: { rooms: { orderBy: { name: 'asc' } } } });
    },

    async updateVenue(actor, id, data) {
      await venueOr404(actor, id);
      return prisma.venue.update({ where: { id }, data });
    },

    async deleteVenue(actor, id) {
      await venueOr404(actor, id);
      if ((await prisma.room.count({ where: { venueId: id } })) > 0) {
        throw conflict('Remova primeiro as salas deste local');
      }
      await prisma.venue.delete({ where: { id } });
    },

    async createRoom(actor, venueId, data) {
      await venueOr404(actor, venueId);
      try {
        return await prisma.room.create({ data: { venueId, ...data } });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Já existe uma sala com este nome neste local');
        throw err;
      }
    },

    async getRoom(actor, id) {
      const room = await roomOr404(actor, id);
      const grouped = await prisma.seat.groupBy({
        by: ['type'],
        where: { roomId: id, isActive: true },
        _count: { _all: true },
      });
      const seatCounts = { NORMAL: 0, VIP: 0 };
      for (const g of grouped) seatCounts[g.type] = g._count._all;
      return { ...room, seatCounts };
    },

    async updateRoom(actor, id, data) {
      const room = await roomOr404(actor, id);
      if (data.capacity !== undefined && room.hasNumberedSeats) {
        throw badRequest('A capacidade de salas numeradas é calculada pelos lugares');
      }
      try {
        return await prisma.room.update({ where: { id }, data });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Já existe uma sala com este nome neste local');
        throw err;
      }
    },

    async listSeats(actor, roomId) {
      await roomOr404(actor, roomId);
      return prisma.seat.findMany({
        where: { roomId },
        orderBy: [{ row: 'asc' }, { number: 'asc' }],
      });
    },

    /** Cria o mapa de lugares da sala de uma só vez (ex.: A–B VIP, C–H normais). */
    async generateSeats(actor, roomId, { rows, replace }) {
      const room = await roomOr404(actor, roomId);
      if (!room.hasNumberedSeats) throw badRequest('Esta sala não tem lugares numerados');

      const existing = await prisma.seat.count({ where: { roomId } });
      if (existing > 0 && !replace) {
        throw conflict('A sala já tem lugares. Envie replace=true para os substituir');
      }
      if (existing > 0 && (await seatsInUse(roomId)) > 0) {
        throw conflict('Existem reservas ou vendas associadas a estes lugares');
      }

      const data = rows.flatMap(({ row, seats, type }) =>
        Array.from({ length: seats }, (_, i) => ({ roomId, row, number: i + 1, type })),
      );
      await prisma.$transaction([
        prisma.seat.deleteMany({ where: { roomId } }),
        prisma.seat.createMany({ data }),
        prisma.room.update({ where: { id: roomId }, data: { capacity: data.length } }),
      ]);
      return { created: data.length };
    },

    async updateSeat(actor, roomId, seatId, data) {
      await roomOr404(actor, roomId);
      const seat = await prisma.seat.findFirst({ where: { id: seatId, roomId } });
      if (!seat) throw notFound('Lugar não encontrado');
      if (data.isActive === false) {
        const sold = await prisma.ticket.count({
          where: { seatId, status: { not: 'CANCELLED' }, session: { startsAt: { gt: new Date() } } },
        });
        if (sold > 0) throw conflict('Este lugar tem ingressos vendidos para sessões futuras');
      }
      return prisma.seat.update({ where: { id: seatId }, data });
    },
  };
}
