import { z } from 'zod';
import { emailSchema, phoneSchema, paginationSchema } from '../../shared/schemas.js';

const role = z.enum(['ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR', 'CUSTOMER']);

export const listQuery = paginationSchema.extend({
  role: role.optional(),
  companyId: z.string().uuid().optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const createBody = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema.optional(),
  role: role.exclude(['CUSTOMER']),
  companyId: z.string().uuid().optional(),
});

export const updateBody = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone: phoneSchema.nullable(),
    isActive: z.boolean(),
    role,
    companyId: z.string().uuid().nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const updateMeBody = z
  .object({ name: z.string().trim().min(2).max(100), phone: phoneSchema.nullable() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');
