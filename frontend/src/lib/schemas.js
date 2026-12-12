import { z } from 'zod';

export const emailField = z.string().trim().toLowerCase().min(1, 'Indique o email').email('Email inválido');

export const passwordField = z
  .string()
  .min(8, 'Pelo menos 8 caracteres')
  .max(72, 'No máximo 72 caracteres')
  .regex(/[A-Za-z]/, 'Deve conter letras')
  .regex(/\d/, 'Deve conter números');

export const phoneField = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\+?[0-9 ]{7,20}$/.test(v), 'Telefone inválido');

export const loginSchema = z.object({ email: emailField, password: z.string().min(1, 'Indique a palavra-passe') });

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Indique o seu nome').max(100),
    email: emailField,
    phone: phoneField,
    password: passwordField,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'As palavras-passe não coincidem', path: ['confirm'] });

export const resetSchema = z
  .object({ password: passwordField, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'As palavras-passe não coincidem', path: ['confirm'] });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Indique a palavra-passe atual'),
    newPassword: passwordField,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { message: 'As palavras-passe não coincidem', path: ['confirm'] });

/** Campo numérico vindo de <input>: aceita texto e converte para inteiro. */
export const intField = (min, max) =>
  z.coerce
    .number({ invalid_type_error: 'Indique um número' })
    .int('Deve ser um número inteiro')
    .min(min, `Mínimo ${min}`)
    .max(max, `Máximo ${max}`);
