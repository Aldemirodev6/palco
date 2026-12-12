import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';

const paymentBody = z.object({ orderId: z.string().uuid(), method: z.enum(['MULTICAIXA_EXPRESS', 'REFERENCE', 'BANK_TRANSFER']), phoneNumber: z.string().trim().max(40).optional() });
const hookBody = z.object({ eventId: z.string().min(1).max(200).optional(), paymentId: z.string().uuid().optional(), id: z.string().optional(), merchantTransactionId: z.string().optional() });

export function paymentsRoutes({ paymentsService, env }) {
  const r = Router();
  r.post('/webhook', validate({ body: hookBody }), asyncHandler(async (req, res) => res.json(await paymentsService.receiveWebhook(req.body, req.get('x-palco-signature')))));
  r.use(authenticate(env));
  r.post('/', validate({ body: paymentBody }), asyncHandler(async (req, res) => res.status(201).json(await paymentsService.initiate(req.user, req.body.orderId, req.body.method, req.body.phoneNumber))));
  r.post('/:id/sandbox-confirm', validate({ params: uuidParams }), asyncHandler(async (req, res) => res.json(await paymentsService.confirmSandbox(req.user, req.params.id))));
  r.get('/:id/status', validate({ params: uuidParams }), asyncHandler(async (req, res) => res.json(await paymentsService.paymentStatus(req.user, req.params.id))));
  r.get('/tickets', asyncHandler(async (req, res) => res.json({ tickets: await paymentsService.listTickets(req.user) })));
  r.get('/orders/:id/tickets', validate({ params: uuidParams }), asyncHandler(async (req, res) => res.json({ tickets: await paymentsService.orderTickets(req.user, req.params.id) })));
  return r;
}
