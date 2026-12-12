import { z } from 'zod';

const secret = z.string().min(32, 'deve ter pelo menos 32 caracteres');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  APP_URL: z.string().url().default('http://localhost:5173'),
  API_URL: z.string().url().default('http://localhost:3333'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),

  DATABASE_URL: z.string().min(1),

  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  QR_HMAC_SECRET: secret,
  PAYMENT_WEBHOOK_SECRET: secret,
  PAYMENT_PROVIDER: z.enum(['sandbox', 'appypay']).default('sandbox'),
  APPYPAY_BASE_URL: z.string().url().optional().or(z.literal('')),
  APPYPAY_AUTH_URL: z.string().url().optional().or(z.literal('')).transform((v) => v || undefined),
  APPYPAY_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  APPYPAY_RESOURCE_ID: z.string().optional(),
  APPYPAY_CLIENT_ID: z.string().optional(),
  APPYPAY_CLIENT_SECRET: z.string().optional(),
  APPYPAY_GPO_KEY: z.string().optional(),
  APPYPAY_REF_KEY: z.string().optional(),

  SMTP_HOST: z.string().optional().transform((v) => v || undefined),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_USER: z.string().optional().transform((v) => v || undefined),
  SMTP_PASS: z.string().optional().transform((v) => v || undefined),
  MAIL_FROM: z.string().default('PALCO <no-reply@palco.local>'),

  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).default(15),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),

  SEAT_HOLD_MINUTES: z.coerce.number().int().positive().default(10),
  CURRENCY: z.string().length(3).default('AOA'),
});

/**
 * Valida e devolve a configuração. Falha cedo (fail-fast) com mensagem clara.
 * Recebe a origem como argumento para ser testável.
 */
export function loadEnv(source = process.env) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuração de ambiente inválida:\n${details}`);
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.PAYMENT_PROVIDER !== 'appypay') {
    throw new Error('Em produção, configure PAYMENT_PROVIDER=appypay. Pagamentos de sandbox não são permitidos.');
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.PAYMENT_PROVIDER === 'appypay' &&
      (!parsed.data.APPYPAY_CLIENT_ID || !parsed.data.APPYPAY_CLIENT_SECRET ||
       !parsed.data.APPYPAY_GPO_KEY || !parsed.data.APPYPAY_REF_KEY)) {
    throw new Error('Configure credenciais e chaves GPO/REF da AppyPay antes de iniciar em produção.');
  }
  return Object.freeze(parsed.data);
}

