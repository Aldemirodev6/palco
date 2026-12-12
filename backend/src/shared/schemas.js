import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Email inválido').max(254);

export const passwordSchema = z
  .string()
  .min(8, 'A palavra-passe deve ter pelo menos 8 caracteres')
  .max(72, 'A palavra-passe deve ter no máximo 72 caracteres')
  .regex(/[A-Za-z]/, 'A palavra-passe deve conter letras')
  .regex(/\d/, 'A palavra-passe deve conter números');

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{7,20}$/, 'Telefone inválido');

export const uuidParams = z.object({ id: z.string().uuid('Identificador inválido') });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const isoDate = z.string().datetime({ offset: true }).transform((v) => new Date(v));
