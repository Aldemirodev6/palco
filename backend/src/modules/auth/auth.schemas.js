import { z } from 'zod';
import { emailSchema, passwordSchema, phoneSchema } from '../../shared/schemas.js';

export const registerBody = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema.optional(),
  password: passwordSchema,
});

export const loginBody = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const tokenBody = z.object({ token: z.string().min(10).max(200) });
export const forgotBody = z.object({ email: emailSchema });
export const resetBody = z.object({ token: z.string().min(10).max(200), password: passwordSchema });
export const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: passwordSchema,
});
