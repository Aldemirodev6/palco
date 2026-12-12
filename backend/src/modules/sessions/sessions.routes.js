import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import * as s from './sessions.schemas.js';

const staff = authorize('ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR');
const manage = authorize('ADMIN', 'EVENT_MANAGER');

export function sessionsRoutes({ sessionsService: svc, env }) {
  const r = Router();
  r.use(authenticate(env));

  r.patch('/:id', manage, validate({ params: uuidParams, body: s.updateSessionBody }),
    asyncHandler(async (req, res) => res.json({ session: await svc.update(req.user, req.params.id, req.body) })));
  r.delete('/:id', manage, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => { await svc.remove(req.user, req.params.id); res.status(204).end(); }));
  r.get('/:id/price-tiers', staff, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => res.json({ priceTiers: await svc.listTiers(req.user, req.params.id) })));
  r.post('/:id/price-tiers', manage, validate({ params: uuidParams, body: s.createTierBody }),
    asyncHandler(async (req, res) =>
      res.status(201).json({ priceTier: await svc.createTier(req.user, req.params.id, req.body) })));
  return r;
}

export function priceTiersRoutes({ sessionsService: svc, env }) {
  const r = Router();
  r.use(authenticate(env), manage);

  r.patch('/:id', validate({ params: uuidParams, body: s.updateTierBody }),
    asyncHandler(async (req, res) => res.json({ priceTier: await svc.updateTier(req.user, req.params.id, req.body) })));
  r.delete('/:id', validate({ params: uuidParams }),
    asyncHandler(async (req, res) => { await svc.removeTier(req.user, req.params.id); res.status(204).end(); }));
  return r;
}
