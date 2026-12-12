import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';

const openBody = z.object({ openingFloatKz: z.coerce.number().int().nonnegative().default(0), notes: z.string().max(500).optional(), requestedCompanyId: z.string().uuid().optional() });
const closeBody = z.object({ countedKz: z.coerce.number().int().nonnegative(), notes: z.string().max(500).optional() });
const saleBody = z.object({ sessionId: z.string().uuid(), method: z.enum(['CASH', 'POS_TERMINAL']).default('CASH'), customerName: z.string().max(120).optional(), customerEmail: z.string().email().optional(), items: z.array(z.object({ priceTierId: z.string().uuid(), quantity: z.coerce.number().int().min(1).max(8), seatIds: z.array(z.string().uuid()).max(8).optional() })).min(1).max(8) });
export function boxOfficeRoutes({ boxOfficeService, env }) {
  const r = Router();
  r.use(authenticate(env), authorize('ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE'));
  r.get('/current', asyncHandler(async (req, res) => res.json({ register: await boxOfficeService.current(req.user) })));
  r.post('/open', validate({ body: openBody }), asyncHandler(async (req, res) => res.status(201).json({ register: await boxOfficeService.open(req.user, req.body) })));
  r.post('/:id/close', validate({ params: uuidParams, body: closeBody }), asyncHandler(async (req, res) => res.json({ register: await boxOfficeService.close(req.user, req.params.id, req.body) })));
  r.post('/sales', authorize('ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE'), validate({ body: saleBody }), asyncHandler(async (req, res) => res.status(201).json(await boxOfficeService.sell(req.user, req.body))));
  return r;
}
