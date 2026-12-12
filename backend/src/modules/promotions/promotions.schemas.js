import { z } from 'zod';
import { isoDate, paginationSchema } from '../../shared/schemas.js';

const fields = {
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, 'Código inválido (3–30: letras, números, _ ou -)'),
  eventId: z.string().uuid().nullable(),
  type: z.enum(['PERCENT', 'FIXED']),
  value: z.number().int().min(1).max(10_000_000),
  maxUses: z.number().int().min(1).nullable(),
  validFrom: isoDate.nullable(),
  validUntil: isoDate.nullable(),
  isActive: z.boolean(),
};
const ok = (v) =>
  !(v.type === 'PERCENT' && v.value !== undefined && v.value > 100) &&
  (!v.validFrom || !v.validUntil || v.validUntil > v.validFrom);
const msg = { message: 'Percentagem máxima de 100 e validade com fim depois do início' };

export const listQuery = paginationSchema.extend({ companyId: z.string().uuid().optional() });
export const createBody = z
  .object({
    companyId: z.string().uuid().optional(),
    code: fields.code,
    eventId: fields.eventId.optional(),
    type: fields.type,
    value: fields.value,
    maxUses: fields.maxUses.optional(),
    validFrom: fields.validFrom.optional(),
    validUntil: fields.validUntil.optional(),
  })
  .refine(ok, msg);
export const updateBody = z
  .object({
    value: fields.value,
    maxUses: fields.maxUses,
    validFrom: fields.validFrom,
    validUntil: fields.validUntil,
    isActive: fields.isActive,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');
