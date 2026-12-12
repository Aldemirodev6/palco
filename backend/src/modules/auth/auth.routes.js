import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import {
  registerBody,
  loginBody,
  tokenBody,
  forgotBody,
  resetBody,
  changePasswordBody,
} from './auth.schemas.js';

export const REFRESH_COOKIE = 'palco_rt';

export function authRoutes({ authService, env }) {
  const router = Router();
  const requireAuth = authenticate(env);

  const limiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Demasiadas tentativas. Tente mais tarde.' } },
  });

  const meta = (req) => ({ ip: req.ip, userAgent: req.get('user-agent') });
  const cookieBase = { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' };
  const setRefreshCookie = (res, token) =>
    res.cookie(REFRESH_COOKIE, token, { ...cookieBase, maxAge: env.JWT_REFRESH_TTL_DAYS * 86_400_000 });

  router.post(
    '/register',
    limiter,
    validate({ body: registerBody }),
    asyncHandler(async (req, res) => {
      const user = await authService.register(req.body);
      res.status(201).json({ user });
    }),
  );

  router.post(
    '/login',
    limiter,
    validate({ body: loginBody }),
    asyncHandler(async (req, res) => {
      const { user, accessToken, refreshToken } = await authService.login(req.body, meta(req));
      setRefreshCookie(res, refreshToken);
      res.json({ user, accessToken });
    }),
  );

  router.post(
    '/refresh',
    asyncHandler(async (req, res) => {
      const { accessToken, refreshToken } = await authService.refresh(
        req.cookies?.[REFRESH_COOKIE],
        meta(req),
      );
      setRefreshCookie(res, refreshToken);
      res.json({ accessToken });
    }),
  );

  router.post(
    '/logout',
    asyncHandler(async (req, res) => {
      await authService.logout(req.cookies?.[REFRESH_COOKIE]);
      res.clearCookie(REFRESH_COOKIE, cookieBase);
      res.status(204).end();
    }),
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => res.json({ user: await authService.me(req.user.id) })),
  );

  router.post(
    '/verify-email',
    limiter,
    validate({ body: tokenBody }),
    asyncHandler(async (req, res) => {
      await authService.verifyEmail(req.body.token);
      res.status(204).end();
    }),
  );

  router.post(
    '/forgot-password',
    limiter,
    validate({ body: forgotBody }),
    asyncHandler(async (req, res) => {
      await authService.forgotPassword(req.body.email);
      res.json({ message: 'Se o email existir, enviámos instruções para recuperar a palavra-passe.' });
    }),
  );

  router.post(
    '/reset-password',
    limiter,
    validate({ body: resetBody }),
    asyncHandler(async (req, res) => {
      await authService.resetPassword(req.body.token, req.body.password);
      res.status(204).end();
    }),
  );

  router.post(
    '/change-password',
    requireAuth,
    limiter,
    validate({ body: changePasswordBody }),
    asyncHandler(async (req, res) => {
      const { currentPassword, newPassword } = req.body;
      const { accessToken, refreshToken } = await authService.changePassword(
        req.user.id,
        currentPassword,
        newPassword,
        meta(req),
      );
      setRefreshCookie(res, refreshToken);
      res.json({ accessToken });
    }),
  );

  router.get(
    '/sessions',
    requireAuth,
    asyncHandler(async (req, res) => res.json({ sessions: await authService.listSessions(req.user.id) })),
  );

  router.delete(
    '/sessions/:id',
    requireAuth,
    validate({ params: uuidParams }),
    asyncHandler(async (req, res) => {
      await authService.revokeSession(req.user.id, req.params.id);
      res.status(204).end();
    }),
  );

  return router;
}
