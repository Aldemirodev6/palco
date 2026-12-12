import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import { listQuery, createBody, updateBody, updateMeBody } from './users.schemas.js';

export function usersRoutes({ usersService, env }) {
  const router = Router();
  router.use(authenticate(env));
  const manage = authorize('ADMIN', 'EVENT_MANAGER');

  // /me tem de vir antes de /:id
  router.patch(
    '/me',
    validate({ body: updateMeBody }),
    asyncHandler(async (req, res) =>
      res.json({ user: await usersService.updateMe(req.user.id, req.body) }),
    ),
  );

  router.get(
    '/',
    manage,
    validate({ query: listQuery }),
    asyncHandler(async (req, res) => res.json(await usersService.list(req.user, req.query))),
  );

  router.post(
    '/',
    manage,
    validate({ body: createBody }),
    asyncHandler(async (req, res) =>
      res.status(201).json({ user: await usersService.create(req.user, req.body) }),
    ),
  );

  router.get(
    '/:id',
    validate({ params: uuidParams }),
    asyncHandler(async (req, res) =>
      res.json({ user: await usersService.get(req.user, req.params.id) }),
    ),
  );

  router.patch(
    '/:id',
    manage,
    validate({ params: uuidParams, body: updateBody }),
    asyncHandler(async (req, res) =>
      res.json({ user: await usersService.update(req.user, req.params.id, req.body) }),
    ),
  );

  return router;
}
