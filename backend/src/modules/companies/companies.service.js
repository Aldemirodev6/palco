import { conflict, forbidden, notFound } from '../../shared/errors.js';
import { isUniqueViolation } from '../../shared/http.js';
import { slugify } from '../../shared/slug.js';

export function createCompaniesService({ prisma }) {
  const canAccess = (actor, id) => actor.role === 'ADMIN' || actor.companyId === id;

  return {
    async list(actor, { page, pageSize, q }) {
      const where = {
        ...(actor.role === 'ADMIN' ? {} : { id: actor.companyId ?? '' }),
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      };
      const [total, items] = await Promise.all([
        prisma.company.count({ where }),
        prisma.company.findMany({
          where,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ]);
      return { items, page, pageSize, total };
    },

    async get(actor, id) {
      if (!canAccess(actor, id)) throw forbidden();
      const company = await prisma.company.findUnique({ where: { id } });
      if (!company) throw notFound('Companhia não encontrada');
      return company;
    },

    async create(data) {
      const slug = data.slug ?? slugify(data.name);
      try {
        return await prisma.company.create({ data: { ...data, slug } });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Já existe uma companhia com este identificador');
        throw err;
      }
    },

    async update(actor, id, data) {
      if (!canAccess(actor, id)) throw forbidden();
      // Gestores não ativam/desativam a própria companhia.
      if (actor.role !== 'ADMIN' && data.isActive !== undefined) {
        throw forbidden('Apenas administradores alteram o estado da companhia');
      }
      const exists = await prisma.company.findUnique({ where: { id } });
      if (!exists) throw notFound('Companhia não encontrada');
      return prisma.company.update({ where: { id }, data });
    },
  };
}
