import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { isUniqueViolation } from '../../shared/http.js';
import { assertCompanyAccess, companyFilter, resolveCompanyId } from '../../shared/permissions.js';
import { slugify } from '../../shared/slug.js';

export const TRANSITIONS = {
  DRAFT: ['PUBLISHED', 'ARCHIVED'],
  PUBLISHED: ['SALES_CLOSED', 'ARCHIVED', 'DRAFT'],
  SALES_CLOSED: ['PUBLISHED', 'ARCHIVED'],
  ARCHIVED: [],
};

export function createEventsService({ prisma }) {
  async function eventOr404(actor, id) {
    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) throw notFound('Evento não encontrado');
    assertCompanyAccess(actor, event.companyId);
    return event;
  }
  async function assertCategory(categoryId) {
    if (categoryId && !(await prisma.category.findUnique({ where: { id: categoryId } }))) {
      throw badRequest('Categoria inválida');
    }
  }
  const salesCount = async (eventId) => {
    const sessions = { session: { eventId } };
    return (
      (await prisma.order.count({ where: sessions })) +
      (await prisma.ticket.count({ where: sessions })) +
      (await prisma.seatHold.count({ where: sessions }))
    );
  };

  return {
    async list(actor, { page, pageSize, companyId, status, q }) {
      const where = {
        ...companyFilter(actor, companyId),
        ...(status ? { status } : {}),
        ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
      };
      const [total, items] = await Promise.all([
        prisma.event.count({ where }),
        prisma.event.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: { category: true, _count: { select: { sessions: true } } },
        }),
      ]);
      return { items, page, pageSize, total };
    },

    async create(actor, data) {
      const companyId = resolveCompanyId(actor, data.companyId);
      await assertCategory(data.categoryId);
      const { companyId: _ignored, ...fields } = data;
      try {
        return await prisma.event.create({
          data: { ...fields, companyId, slug: fields.slug ?? slugify(fields.title) },
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Já existe um evento com este identificador (slug)');
        throw err;
      }
    },

    async get(actor, id) {
      await eventOr404(actor, id);
      return prisma.event.findUnique({
        where: { id },
        include: { category: true, _count: { select: { sessions: true } } },
      });
    },

    async update(actor, id, data) {
      const event = await eventOr404(actor, id);
      if (event.status === 'ARCHIVED') throw conflict('Eventos arquivados não podem ser editados');
      await assertCategory(data.categoryId);
      const open = data.salesOpenAt !== undefined ? data.salesOpenAt : event.salesOpenAt;
      const close = data.salesCloseAt !== undefined ? data.salesCloseAt : event.salesCloseAt;
      if (open && close && close <= open) throw badRequest('O fecho das vendas deve ser depois da abertura');
      try {
        return await prisma.event.update({ where: { id }, data });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Já existe um evento com este identificador (slug)');
        throw err;
      }
    },

    /** Publicar, encerrar vendas, reabrir ou arquivar, respeitando as transições permitidas. */
    async changeStatus(actor, id, next) {
      const event = await eventOr404(actor, id);
      if (!TRANSITIONS[event.status].includes(next)) {
        throw conflict(`Transição inválida: ${event.status} → ${next}`);
      }
      if (next === 'PUBLISHED') {
        const sessions = await prisma.eventSession.findMany({
          where: { eventId: id, status: 'SCHEDULED', startsAt: { gt: new Date() } },
          include: { priceTiers: { where: { isActive: true }, select: { id: true } } },
        });
        if (!sessions.some((s) => s.priceTiers.length > 0)) {
          throw conflict('Para publicar, o evento precisa de uma sessão futura com pelo menos um preço ativo');
        }
      }
      if (next === 'DRAFT' && (await salesCount(id)) > 0) {
        throw conflict('Não é possível voltar a rascunho: já existem reservas ou vendas');
      }
      return prisma.event.update({
        where: { id },
        data: { status: next, archivedAt: next === 'ARCHIVED' ? new Date() : null },
      });
    },

    /** Só elimina eventos sem qualquer reserva ou venda; caso contrário, arquivar. */
    async remove(actor, id) {
      await eventOr404(actor, id);
      if ((await salesCount(id)) > 0) {
        throw conflict('O evento tem reservas ou vendas. Arquive-o em vez de eliminar');
      }
      await prisma.$transaction([
        prisma.promotion.updateMany({ where: { eventId: id }, data: { eventId: null, isActive: false } }),
        prisma.eventSession.deleteMany({ where: { eventId: id } }),
        prisma.event.delete({ where: { id } }),
      ]);
    },
  };
}
