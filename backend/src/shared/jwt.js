import jwt from 'jsonwebtoken';

const ISSUER = 'palco';

export function signAccessToken(user, env) {
  return jwt.sign(
    { role: user.role, companyId: user.companyId ?? null },
    env.JWT_ACCESS_SECRET,
    { subject: user.id, expiresIn: env.JWT_ACCESS_TTL, issuer: ISSUER, algorithm: 'HS256' },
  );
}

export function verifyAccessToken(token, env) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: ISSUER, algorithms: ['HS256'] });
}
