import { verifyAccessToken } from '../shared/jwt.js';
import { forbidden, unauthorized } from '../shared/errors.js';

/** Exige "Authorization: Bearer <accessToken>" e define req.user. */
export function authenticate(env) {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return next(unauthorized());
    try {
      const payload = verifyAccessToken(header.slice(7), env);
      req.user = { id: payload.sub, role: payload.role, companyId: payload.companyId ?? null };
      return next();
    } catch {
      return next(unauthorized('Token inválido ou expirado'));
    }
  };
}

/** Exige que o utilizador autenticado tenha um dos perfis indicados. */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    return roles.includes(req.user.role) ? next() : next(forbidden());
  };
