import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';

const scanBody = z.object({ token: z.string().min(1).max(1000), device: z.string().max(120).optional() });
export function validationRoutes({ validationService, env }) {
  const r = Router();
  r.use(authenticate(env), authorize('ADMIN', 'EVENT_MANAGER', 'VALIDATOR'));
  r.get('/sessions', asyncHandler(async (req, res) => res.json({ sessions: await validationService.sessions(req.user) })));
  r.post('/sessions/:id/scan', validate({ params: uuidParams, body: scanBody }), asyncHandler(async (req, res) => res.json(await validationService.scan(req.user, req.params.id, req.body.token, req.body.device))));
  return r;
}
