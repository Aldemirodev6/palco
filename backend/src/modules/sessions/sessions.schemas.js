import { z } from 'zod';
import { isoDate } from '../../shared/schemas.js';

const feeBps = z.number().int().min(0).max(2500);

export const createSessionBody = z
  .object({
    roomId: z.string().uuid(),
    startsAt: isoDate,
    endsAt: isoDate.optional(),
    capacity: z.number().int().min(1).optional(),
    serviceFeeBps: feeBps.default(0),
  })
  .refine((v) => !v.endsAt || v.endsAt > v.startsAt, {
    message: 'O fim deve ser depois do início',
    path: ['endsAt'],
  });

export const updateSessionBody = z
  .object({
    startsAt: isoDate,
    endsAt: isoDate.nullable(),
    status: z.enum(['SCHEDULED', 'CANCELLED']),
    serviceFeeBps: feeBps,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar');

const tierFields = {
  name: z.string().trim().min(1).max(80),
  seatType: z.enum(['NORMAL', 'VIP']).nullable(),
  priceKz: z.number().int().min(0).max(10_000_000),
  isPresale: z.boolean(),
  availableFrom: isoDate.nullable(),
  availableUntil: isoDate.nullable(),
  quota: z.number().int().min(1).nullable(),
  isActive: z.boolean(),
};
const windowOk = (v) => !v.availableFrom || !v.availableUntil || v.availableUntil > v.availableFrom;
const windowMsg = { message: 'O fim da disponibilidade deve ser depois do início', path: ['availableUntil'] };

export const createTierBody = z
  .object({
    name: tierFields.name,
    seatType: tierFields.seatType.optional(),
    priceKz: tierFields.priceKz,
    isPresale: tierFields.isPresale.default(false),
    availableFrom: tierFields.availableFrom.optional(),
    availableUntil: tierFields.availableUntil.optional(),
    quota: tierFields.quota.optional(),
  })
  .refine(windowOk, windowMsg);

export const updateTierBody = z
  .object(tierFields)
  .omit({ seatType: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nada para atualizar')
  .refine(windowOk, windowMsg);
