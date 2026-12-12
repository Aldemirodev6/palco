import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';

const query = z.object({ from: z.coerce.date().default(() => new Date(Date.now() - 30 * 86_400_000)), to: z.coerce.date().default(() => new Date()) }).refine((v) => v.from <= v.to, { message: 'Intervalo de datas inválido' });
export function reportsRoutes({ reportsService, env }) {
  const r = Router();
  r.use(authenticate(env), authorize('ADMIN', 'EVENT_MANAGER'));
  r.get('/dashboard', validate({ query }), asyncHandler(async (req, res) => res.json(await reportsService.dashboard(req.user, req.query))));
  r.get('/sales.csv', validate({ query }), asyncHandler(async (req, res) => { res.type('text/csv; charset=utf-8').attachment('palco-vendas.csv').send(await reportsService.salesCsv(req.user, req.query)); }));
  return r;
}
