import { badRequest, conflict, notFound } from '../../shared/errors.js';
import { isUniqueViolation } from '../../shared/http.js';
import { assertCompanyAccess, companyFilter, resolveCompanyId } from '../../shared/permissions.js';

export function createPromotionsService({ prisma }) {
  async function promoOr404(actor, id) {
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) throw notFound('Promoção não encontrada');
    assertCompanyAccess(actor, promo.companyId);
    return promo;
  }

  return {
    async list(actor, { page, pageSize, companyId }) {
      const where = companyFilter(actor, companyId);
      const [total, items] = await Promise.all([
        prisma.promotion.count({ where }),
        prisma.promotion.findMany({
          where,
          orderBy: { code: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ]);
      return { items, page, pageSize, total };
    },

    async create(actor, data) {
      const companyId = resolveCompanyId(actor, data.companyId);
      if (data.eventId) {
        const event = await prisma.event.findUnique({ where: { id: data.eventId } });
        if (!event || event.companyId !== companyId) throw badRequest('Evento inválido');
      }
      const { companyId: _ignored, ...fields } = data;
      try {
        return await prisma.promotion.create({ data: { ...fields, companyId } });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Já existe uma promoção com este código');
        throw err;
      }
    },

    async update(actor, id, data) {
      const promo = await promoOr404(actor, id);
      const value = data.value ?? promo.value;
      const from = data.validFrom !== undefined ? data.validFrom : promo.validFrom;
      const until = data.validUntil !== undefined ? data.validUntil : promo.validUntil;
      if (promo.type === 'PERCENT' && value > 100) throw badRequest('Percentagem máxima de 100');
      if (from && until && until <= from) throw badRequest('A validade deve terminar depois de começar');
      if (data.maxUses != null && data.maxUses < promo.usedCount) {
        throw badRequest('O limite não pode ser inferior às utilizações já feitas');
      }
      return prisma.promotion.update({ where: { id }, data });
    },

    async remove(actor, id) {
      const promo = await promoOr404(actor, id);
      if (promo.usedCount > 0 || (await prisma.order.count({ where: { promotionId: id } })) > 0) {
        throw conflict('Promoção já utilizada. Desative-a em vez de eliminar');
      }
      await prisma.promotion.delete({ where: { id } });
    },
  };
}
