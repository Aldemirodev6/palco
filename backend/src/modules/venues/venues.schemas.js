import { z } from 'zod';
import { paginationSchema } from '../../shared/schemas.js';

const companyId = z.string().uuid();

export const listQuery = paginationSchema.extend({
  companyId: companyId.optional(),
  q: z.string().trim().min(1).max(100).optional(),
});
export const createVenueBody = z.object({
  companyId: companyId.optional(),
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
});
export const updateVenueBody = createVenueBody
  .omit({ companyId: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const createRoomBody = z.object({
  name: z.string().trim().min(1).max(80),
  capacity: z.number().int().min(1).max(100_000),
  hasNumberedSeats: z.boolean().default(true),
});
export const updateRoomBody = z
  .object({ name: z.string().trim().min(1).max(80), capacity: z.number().int().min(1).max(100_000) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

export const generateSeatsBody = z
  .object({
    rows: z
      .array(
        z.object({
          row: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}$/, 'Fila inválida (A–Z)'),
          seats: z.number().int().min(1).max(100),
          type: z.enum(['NORMAL', 'VIP']).default('NORMAL'),
        }),
      )
      .min(1)
      .max(60),
    replace: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const labels = v.rows.map((r) => r.row);
    if (new Set(labels).size !== labels.length) {
      ctx.addIssue({ code: 'custom', message: 'Filas repetidas', path: ['rows'] });
    }
    if (v.rows.reduce((n, r) => n + r.seats, 0) > 5000) {
      ctx.addIssue({ code: 'custom', message: 'Máximo de 5000 lugares por sala', path: ['rows'] });
    }
  });

export const seatParams = z.object({ id: z.string().uuid(), seatId: z.string().uuid() });
export const updateSeatBody = z
  .object({ type: z.enum(['NORMAL', 'VIP']), isActive: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');
