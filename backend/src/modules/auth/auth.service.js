import { signAccessToken } from '../../shared/jwt.js';
import { sha256, randomToken } from '../../shared/crypto.js';
import { hashPassword, verifyPassword, dummyVerify } from '../../shared/password.js';
import { badRequest, conflict, forbidden, notFound, unauthorized, AppError } from '../../shared/errors.js';
import { isUniqueViolation } from '../../shared/http.js';

const DAY = 24 * 60 * 60 * 1000;

export function toPublicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    companyId: u.companyId,
    isActive: u.isActive,
    emailVerified: Boolean(u.emailVerifiedAt),
    createdAt: u.createdAt,
  };
}

export function createAuthService({ prisma, env, mailer }) {
  const invalidCredentials = () =>
    new AppError('Email ou palavra-passe incorretos', { status: 401, code: 'INVALID_CREDENTIALS' });

  async function issueSession(user, meta = {}) {
    const refreshToken = randomToken();
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * DAY);
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        userAgent: meta.userAgent?.slice(0, 255),
        ip: meta.ip,
        expiresAt,
      },
    });
    return { accessToken: signAccessToken(user, env), refreshToken };
  }

  const revokeAllSessions = (userId) =>
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

  async function createEmailToken(userId, type, ttlMs) {
    const token = randomToken(32);
    await prisma.emailToken.create({
      data: { userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) },
    });
    return token;
  }

  async function sendVerification(user) {
    const token = await createEmailToken(user.id, 'VERIFY_EMAIL', DAY);
    await mailer.sendMail({
      to: user.email,
      subject: 'Confirme o seu email — PALCO',
      text: `Olá ${user.name},\n\nConfirme o seu email:\n${env.APP_URL}/verificar-email?token=${token}\n\nO link expira em 24 horas.`,
    });
  }

  /** Envia o link de definição de palavra-passe (recuperação ou convite de staff). */
  async function sendPasswordReset(user, { invite = false } = {}) {
    const token = await createEmailToken(user.id, 'RESET_PASSWORD', invite ? 3 * DAY : 60 * 60 * 1000);
    await mailer.sendMail({
      to: user.email,
      subject: invite ? 'Convite para o PALCO' : 'Recuperação de palavra-passe — PALCO',
      text: `Olá ${user.name},\n\nDefina a sua palavra-passe:\n${env.APP_URL}/redefinir-palavra-passe?token=${token}\n\nSe não pediu isto, ignore este email.`,
    });
  }

  /** Consome um token de email de forma atómica (uso único, não expirado). */
  async function consumeEmailToken(rawToken, type) {
    const record = await prisma.emailToken.findUnique({ where: { tokenHash: sha256(rawToken) } });
    if (!record || record.type !== type || record.usedAt || record.expiresAt <= new Date()) {
      throw badRequest('Link inválido ou expirado');
    }
    const claimed = await prisma.emailToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw badRequest('Link inválido ou expirado');
    return record;
  }

  return {
    sendPasswordReset,

    async register({ name, email, phone, password }) {
      const passwordHash = await hashPassword(password, env.BCRYPT_ROUNDS);
      let user;
      try {
        user = await prisma.user.create({
          data: { name, email, phone, passwordHash, role: 'CUSTOMER' },
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Este email já está registado');
        throw err;
      }
      await sendVerification(user);
      return toPublicUser(user);
    },

    async login({ email, password }, meta) {
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        await dummyVerify(password, env.BCRYPT_ROUNDS);
        throw invalidCredentials();
      }
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new AppError('Conta temporariamente bloqueada por tentativas falhadas', {
          status: 429,
          code: 'ACCOUNT_LOCKED',
        });
      }
      if (!(await verifyPassword(password, user.passwordHash))) {
        const updated = await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: { increment: 1 } },
        });
        if (updated.failedLogins >= env.LOGIN_MAX_ATTEMPTS) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLogins: 0,
              lockedUntil: new Date(Date.now() + env.LOGIN_LOCK_MINUTES * 60_000),
            },
          });
        }
        throw invalidCredentials();
      }
      if (!user.isActive) throw forbidden('Conta desativada');

      await prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: null },
      });
      const session = await issueSession(user, meta);
      return { user: toPublicUser(user), ...session };
    },

    /** Rotação do refresh token, com deteção de reutilização (possível roubo). */
    async refresh(rawToken, meta) {
      if (!rawToken) throw unauthorized('Sessão inválida');
      const record = await prisma.refreshToken.findUnique({
        where: { tokenHash: sha256(rawToken) },
        include: { user: true },
      });
      if (!record) throw unauthorized('Sessão inválida');
      if (record.revokedAt) {
        await revokeAllSessions(record.userId);
        throw unauthorized('Sessão inválida');
      }
      if (record.expiresAt <= new Date() || !record.user.isActive) {
        throw unauthorized('Sessão expirada');
      }
      const claimed = await prisma.refreshToken.updateMany({
        where: { id: record.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (claimed.count === 0) throw unauthorized('Sessão inválida');
      return issueSession(record.user, meta);
    },

    async logout(rawToken) {
      if (!rawToken) return;
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async me(userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || !user.isActive) throw unauthorized();
      return toPublicUser(user);
    },

    listSessions(userId) {
      return prisma.refreshToken.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, userAgent: true, ip: true, createdAt: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      });
    },

    async revokeSession(userId, sessionId) {
      const res = await prisma.refreshToken.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (res.count === 0) throw notFound('Sessão não encontrada');
    },

    async verifyEmail(token) {
      const record = await consumeEmailToken(token, 'VERIFY_EMAIL');
      await prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      });
    },

    /** Resposta sempre igual, exista ou não o email (evita enumeração de contas). */
    async forgotPassword(email) {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user?.isActive) await sendPasswordReset(user);
    },

    async resetPassword(token, password) {
      const record = await consumeEmailToken(token, 'RESET_PASSWORD');
      const passwordHash = await hashPassword(password, env.BCRYPT_ROUNDS);
      const user = await prisma.user.findUnique({ where: { id: record.userId } });
      await prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          failedLogins: 0,
          lockedUntil: null,
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        },
      });
      await revokeAllSessions(record.userId);
    },

    async changePassword(userId, currentPassword, newPassword, meta) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
        throw new AppError('Palavra-passe atual incorreta', {
          status: 400,
          code: 'WRONG_PASSWORD',
        });
      }
      const passwordHash = await hashPassword(newPassword, env.BCRYPT_ROUNDS);
      await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
      await revokeAllSessions(userId);
      return issueSession(user, meta);
    },
  };
}
