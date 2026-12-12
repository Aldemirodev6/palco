import { badRequest, forbidden } from './errors.js';

export const STAFF_ROLES = ['EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR'];
const MANAGEABLE_BY_MANAGER = ['BOX_OFFICE', 'VALIDATOR'];

/** Perfis que o utilizador pode criar através da gestão de utilizadores. */
export function creatableRoles(actor) {
  if (actor.role === 'ADMIN') return ['ADMIN', ...STAFF_ROLES];
  if (actor.role === 'EVENT_MANAGER') return MANAGEABLE_BY_MANAGER;
  return [];
}

/** O ator pode gerir (ver/alterar) o utilizador alvo? */
export function canManageUser(actor, target) {
  if (actor.role === 'ADMIN') return true;
  if (actor.role !== 'EVENT_MANAGER' || !actor.companyId) return false;
  return target.companyId === actor.companyId && MANAGEABLE_BY_MANAGER.includes(target.role);
}

/** ADMIN não pertence a companhia; perfis de staff exigem companhia. */
export function assertRoleCompany(role, companyId) {
  if (role === 'ADMIN' && companyId) {
    throw badRequest('Um administrador da plataforma não pertence a uma companhia');
  }
  if (STAFF_ROLES.includes(role) && !companyId) {
    throw badRequest('companyId é obrigatório para este perfil');
  }
}

/** Acesso a um recurso de uma companhia: ADMIN sempre; restantes só da sua companhia. */
export function assertCompanyAccess(actor, companyId) {
  if (actor.role === 'ADMIN') return;
  if (actor.companyId && actor.companyId === companyId) return;
  throw forbidden();
}

/** Companhia onde um recurso novo será criado. ADMIN tem de a indicar. */
export function resolveCompanyId(actor, requested) {
  if (actor.role === 'ADMIN') {
    if (!requested) throw badRequest('companyId é obrigatório');
    return requested;
  }
  if (!actor.companyId) throw forbidden();
  return actor.companyId;
}

/** Filtro Prisma por companhia para listagens. */
export function companyFilter(actor, requested) {
  if (actor.role === 'ADMIN') return requested ? { companyId: requested } : {};
  return { companyId: actor.companyId ?? '00000000-0000-0000-0000-000000000000' };
}
