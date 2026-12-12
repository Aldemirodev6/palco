import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import * as s from './events.schemas.js';
import { createSessionBody } from '../sessions/sessions.schemas.js';

const staff = authorize('ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR');
const manage = authorize('ADMIN', 'EVENT_MANAGER');

export function eventsRoutes({ eventsService: svc, sessionsService, env }) {
  const r = Router();
  r.use(authenticate(env));

  r.get('/', staff, validate({ query: s.listQuery }),
    asyncHandler(async (req, res) => res.json(await svc.list(req.user, req.query))));
  r.post('/', manage, validate({ body: s.createBody }),
    asyncHandler(async (req, res) => res.status(201).json({ event: await svc.create(req.user, req.body) })));
  r.get('/:id', staff, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => res.json({ event: await svc.get(req.user, req.params.id) })));
  r.patch('/:id', manage, validate({ params: uuidParams, body: s.updateBody }),
    asyncHandler(async (req, res) => res.json({ event: await svc.update(req.user, req.params.id, req.body) })));
  r.post('/:id/status', manage, validate({ params: uuidParams, body: s.statusBody }),
    asyncHandler(async (req, res) =>
      res.json({ event: await svc.changeStatus(req.user, req.params.id, req.body.status) })));
  r.delete('/:id', manage, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => { await svc.remove(req.user, req.params.id); res.status(204).end(); }));

  r.get('/:id/sessions', staff, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => res.json({ sessions: await sessionsService.listForEvent(req.user, req.params.id) })));
  r.post('/:id/sessions', manage, validate({ params: uuidParams, body: createSessionBody }),
    asyncHandler(async (req, res) =>
      res.status(201).json({ session: await sessionsService.create(req.user, req.params.id, req.body) })));
  return r;
}
