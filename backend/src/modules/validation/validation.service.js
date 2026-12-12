import { verifyTicketCode, signTicketCode } from '../../shared/qr.js';
import { assertCompanyAccess } from '../../shared/permissions.js';

export function createValidationService({ prisma, env }) {
  return {
    async scan(actor, sessionId, token, device) {
      const code = verifyTicketCode(token, env.QR_HMAC_SECRET);
      if (!code) {
        await prisma.ticketScan.create({ data: { sessionId, validatorId: actor.id, scannedCode: String(token).slice(0, 255), result: 'INVALID_SIGNATURE', device } });
        return { result: 'INVALID_SIGNATURE' };
      }
      const ticket = await prisma.ticket.findUnique({ where: { code }, include: { order: { include: { company: true } }, session: { include: { event: true } } } });
      if (!ticket) {
        await prisma.ticketScan.create({ data: { sessionId, validatorId: actor.id, scannedCode: code, result: 'NOT_FOUND', device } });
        return { result: 'NOT_FOUND' };
      }
      assertCompanyAccess(actor, ticket.order.companyId);
      let result;
      if (ticket.sessionId !== sessionId) result = 'WRONG_SESSION';
      else if (ticket.status === 'CANCELLED') result = 'CANCELLED';
      else if (ticket.status === 'USED') result = 'ALREADY_USED';
      else {
        const updated = await prisma.ticket.updateMany({ where: { id: ticket.id, status: 'VALID' }, data: { status: 'USED', usedAt: new Date(), usedById: actor.id } });
        result = updated.count === 1 ? 'VALID' : 'ALREADY_USED';
      }
      await prisma.ticketScan.create({ data: { ticketId: ticket.id, sessionId, validatorId: actor.id, scannedCode: code, result, device } });
      const seat = ticket.seatId ? await prisma.seat.findUnique({ where: { id: ticket.seatId } }) : null;
      return { result, ticket: { code: ticket.code, qrToken: signTicketCode(ticket.code, env.QR_HMAC_SECRET), status: result === 'VALID' ? 'USED' : ticket.status, event: ticket.session.event.title, holderName: ticket.holderName, seat } };
    },

    async sessions(actor) {
      const where = { status: 'SCHEDULED', startsAt: { gte: new Date(Date.now() - 12 * 60 * 60_000) } };
      const companyWhere = actor.role === 'ADMIN' ? {} : { event: { companyId: actor.companyId } };
      const items = await prisma.eventSession.findMany({ where: { ...where, ...companyWhere }, include: { event: true, room: { include: { venue: true } } }, orderBy: { startsAt: 'asc' } });
      return items;
    },
  };
}
