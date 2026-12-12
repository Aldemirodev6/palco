import { z } from 'zod';
import { isoDate, paginationSchema } from '../../shared/schemas.js';

export const listQuery = paginationSchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().toLowerCase().max(60).optional(), // slug da categoria
  from: isoDate.optional(),
  to: isoDate.optional(),
});
