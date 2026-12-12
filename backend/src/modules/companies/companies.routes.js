import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import { listQuery, createBody, updateBody } from './companies.schemas.js';

export function companiesRoutes({ companiesService, env }) {
  const router = Router();
  router.use(authenticate(env));
  const companyStaff = authorize('ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR');

  router.get(
    '/',
    companyStaff,
    validate({ query: listQuery }),
    asyncHandler(async (req, res) => res.json(await companiesService.list(req.user, req.query))),
  );

  router.post(
    '/',
    authorize('ADMIN'),
    validate({ body: createBody }),
    asyncHandler(async (req, res) =>
      res.status(201).json({ company: await companiesService.create(req.body) }),
    ),
  );

  router.get(
    '/:id',
    companyStaff,
    validate({ params: uuidParams }),
    asyncHandler(async (req, res) =>
      res.json({ company: await companiesService.get(req.user, req.params.id) }),
    ),
  );

  router.patch(
    '/:id',
    authorize('ADMIN', 'EVENT_MANAGER'),
    validate({ params: uuidParams, body: updateBody }),
    asyncHandler(async (req, res) =>
      res.json({ company: await companiesService.update(req.user, req.params.id, req.body) }),
    ),
  );

  return router;
}
