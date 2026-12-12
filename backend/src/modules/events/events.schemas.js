import { z } from 'zod';
import { isoDate, paginationSchema } from '../../shared/schemas.js';

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/);
const status = z.enum(['DRAFT', 'PUBLISHED', 'SALES_CLOSED', 'ARCHIVED']);

export const listQuery = paginationSchema.extend({
  companyId: z.string().uuid().optional(),
  status: status.optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

const base = {
  title: z.string().trim().min(2).max(150),
  slug,
  synopsis: z.string().trim().max(5000).nullable(),
  posterUrl: z.string().url().max(500).nullable(),
  categoryId: z.string().uuid().nullable(),
  salesOpenAt: isoDate.nullable(),
  salesCloseAt: isoDate.nullable(),
};

const windowOk = (v) => !v.salesOpenAt || !v.salesCloseAt || v.salesCloseAt > v.salesOpenAt;

export const createBody = z
  .object({
    companyId: z.string().uuid().optional(),
    title: base.title,
    slug: base.slug.optional(),
    synopsis: base.synopsis.optional(),
    posterUrl: base.posterUrl.optional(),
    categoryId: base.categoryId.optional(),
    salesOpenAt: base.salesOpenAt.optional(),
    salesCloseAt: base.salesCloseAt.optional(),
  })
  .refine(windowOk, { message: 'O fecho das vendas deve ser depois da abertura', path: ['salesCloseAt'] });

export const updateBody = z
  .object(base)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar')
  .refine(windowOk, { message: 'O fecho das vendas deve ser depois da abertura', path: ['salesCloseAt'] });

export const statusBody = z.object({ status });
