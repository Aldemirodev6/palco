import { randomToken } from '../../shared/crypto.js';
import { hashPassword } from '../../shared/password.js';
import { conflict, forbidden, notFound } from '../../shared/errors.js';
import { isUniqueViolation } from '../../shared/http.js';
import { assertRoleCompany, canManageUser, creatableRoles } from '../../shared/permissions.js';
import { toPublicUser } from '../auth/auth.service.js';

export function createUsersService({ prisma, env, authService }) {
  return {
    async list(actor, { page, pageSize, role, companyId, q }) {
      const where = {
        ...(actor.role === 'ADMIN' ? (companyId ? { companyId } : {}) : { companyId: actor.companyId }),
        ...(role ? { role } : {}),
        ...(q
          ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] }
          : {}),
      };
      const [total, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ]);
      return { items: users.map(toPublicUser), page, pageSize, total };
    },

    async get(actor, id) {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) throw notFound('Utilizador não encontrado');
      if (actor.id !== user.id && !canManageUser(actor, user)) throw forbidden();
      return toPublicUser(user);
    },

    async create(actor, data) {
      if (!creatableRoles(actor).includes(data.role)) {
        throw forbidden('Não pode criar utilizadores com este perfil');
      }
      const companyId =
        actor.role === 'ADMIN' ? (data.role === 'ADMIN' ? null : (data.companyId ?? null)) : actor.companyId;
      assertRoleCompany(data.role, companyId);
      if (companyId && !(await prisma.company.findUnique({ where: { id: companyId } }))) {
        throw notFound('Companhia não encontrada');
      }

      // Palavra-passe aleatória inutilizável: o utilizador define a sua pelo email de convite.
      const passwordHash = await hashPassword(randomToken(), env.BCRYPT_ROUNDS);
      let user;
      try {
        user = await prisma.user.create({
          data: {
            name: data.name,
            email: data.email,
            phone: data.phone,
            role: data.role,
            companyId,
            passwordHash,
            emailVerifiedAt: new Date(),
          },
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Este email já está registado');
        throw err;
      }
      await authService.sendPasswordReset(user, { invite: true });
      return toPublicUser(user);
    },

    async update(actor, id, data) {
      const target = await prisma.user.findUnique({ where: { id } });
      if (!target) throw notFound('Utilizador não encontrado');
      if (!canManageUser(actor, target)) throw forbidden();
      if (actor.id === target.id && (data.isActive === false || data.role !== undefined)) {
        throw forbidden('Não pode alterar o seu próprio perfil ou estado');
      }

      const patch = {};
      if (data.name !== undefined) patch.name = data.name;
      if (data.phone !== undefined) patch.phone = data.phone;
      if (data.isActive !== undefined) patch.isActive = data.isActive;

      if (data.role !== undefined || data.companyId !== undefined) {
        if (actor.role !== 'ADMIN') throw forbidden('Apenas administradores alteram perfil ou companhia');
        const role = data.role ?? target.role;
        const companyId = role === 'ADMIN' ? null : data.companyId !== undefined ? data.companyId : target.companyId;
        assertRoleCompany(role, companyId);
        patch.role = role;
        patch.companyId = companyId;
      }

      const user = await prisma.user.update({ where: { id }, data: patch });
      if (patch.isActive === false) {
        await prisma.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return toPublicUser(user);
    },

    async updateMe(userId, data) {
      const user = await prisma.user.update({ where: { id: userId }, data });
      return toPublicUser(user);
    },
  };
}
