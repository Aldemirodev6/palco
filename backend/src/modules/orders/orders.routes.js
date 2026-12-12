import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';

const body = z.object({
  sessionId: z.string().uuid(),
  items: z.array(z.object({ priceTierId: z.string().uuid(), quantity: z.coerce.number().int().min(1).max(8).optional(), seatIds: z.array(z.string().uuid()).max(8).optional() })).min(1).max(8),
  promotionCode: z.string().trim().min(1).max(40).optional(),
  customerName: z.string().trim().min(2).max(120).optional(),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().trim().max(40).optional(),
}).superRefine((value, ctx) => {
  for (const [i, item] of value.items.entries()) {
    if (!item.quantity && !item.seatIds?.length) ctx.addIssue({ code: 'custom', path: ['items', i, 'quantity'], message: 'Informe a quantidade ou os lugares' });
  }
});

export function ordersRoutes({ ordersService, env }) {
  const r = Router();
  r.use(authenticate(env));
  r.get('/', asyncHandler(async (req, res) => res.json({ orders: await ordersService.listMine(req.user) })));
  r.post('/', validate({ body }), asyncHandler(async (req, res) => res.status(201).json({ order: await ordersService.create(req.user, req.body) })));
  r.get('/:id', validate({ params: uuidParams }), asyncHandler(async (req, res) => res.json({ order: await ordersService.get(req.user, req.params.id) })));
  r.post('/:id/cancel', validate({ params: uuidParams }), asyncHandler(async (req, res) => res.json(await ordersService.cancel(req.user, req.params.id))));
  return r;
}
