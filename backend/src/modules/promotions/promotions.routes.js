import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import * as s from './promotions.schemas.js';

export function promotionsRoutes({ promotionsService: svc, env }) {
  const r = Router();
  r.use(authenticate(env), authorize('ADMIN', 'EVENT_MANAGER'));

  r.get('/', validate({ query: s.listQuery }),
    asyncHandler(async (req, res) => res.json(await svc.list(req.user, req.query))));
  r.post('/', validate({ body: s.createBody }),
    asyncHandler(async (req, res) => res.status(201).json({ promotion: await svc.create(req.user, req.body) })));
  r.patch('/:id', validate({ params: uuidParams, body: s.updateBody }),
    asyncHandler(async (req, res) => res.json({ promotion: await svc.update(req.user, req.params.id, req.body) })));
  r.delete('/:id', validate({ params: uuidParams }),
    asyncHandler(async (req, res) => { await svc.remove(req.user, req.params.id); res.status(204).end(); }));
  return r;
}
