import { z } from 'zod';
import { emailSchema, phoneSchema, paginationSchema } from '../../shared/schemas.js';

const fields = {
  name: z.string().trim().min(2).max(120),
  logoUrl: z.string().url().max(500).nullable(),
  description: z.string().trim().max(2000).nullable(),
  email: emailSchema.nullable(),
  phone: phoneSchema.nullable(),
};

export const listQuery = paginationSchema.extend({ q: z.string().trim().min(1).max(100).optional() });

export const createBody = z.object({
  name: fields.name,
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/).optional(),
  logoUrl: fields.logoUrl.optional(),
  description: fields.description.optional(),
  email: fields.email.optional(),
  phone: fields.phone.optional(),
});

export const updateBody = z
  .object({ ...fields, isActive: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');
