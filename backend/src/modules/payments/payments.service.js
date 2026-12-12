import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { badRequest, conflict, forbidden, notFound } from '../../shared/errors.js';
import { createTicketCode, signTicketCode } from '../../shared/qr.js';
import { createAppyPayClient } from './appypay.js';

const signatureFor = (body, secret) => createHmac('sha256', secret).update(JSON.stringify(body)).digest('hex');
const matchesSignature = (body, signature, secret) => {
  if (!signature || typeof signature !== 'string') return false;
  const expected = Buffer.from(signatureFor(body, secret), 'hex');
  let supplied;
  try { supplied = Buffer.from(signature, 'hex'); } catch { return false; }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
};

export function createPaymentsService({ prisma, env }) {
  const appyPay = createAppyPayClient(env);
  async function issue(tx, order) {
    const items = await tx.orderItem.findMany({ where: { orderId: order.id }, include: { priceTier: true } });
    const created = [];
    for (const item of items) {
      for (let n = 0; n < item.quantity; n += 1) {
        const code = createTicketCode();
        created.push(await tx.ticket.create({ data: {
          code, orderId: order.id, orderItemId: item.id, sessionId: order.sessionId,
          seatId: item.seatId, priceTierId: item.priceTierId, holderName: order.customerName,
        } }));
      }
      await tx.priceTier.update({ where: { id: item.priceTierId }, data: { soldCount: { increment: item.quantity } } });
    }
    if (order.items?.length) void order.items;
    await tx.eventSession.update({ where: { id: order.sessionId }, data: { soldCount: { increment: items.reduce((sum, item) => sum + (item.seatId ? 0 : item.quantity), 0) } } });
    await tx.seatHold.updateMany({ where: { orderId: order.id, releasedAt: null }, data: { releasedAt: new Date() } });
    return created.map((ticket) => ({ ...ticket, qrToken: signTicketCode(ticket.code, env.QR_HMAC_SECRET) }));
  }

  async function confirm(paymentId, sourceEventId) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: paymentId }, include: { order: { include: { items: true } } } });
      if (!payment) throw notFound('Pagamento não encontrado');
      if (payment.status === 'CONFIRMED') return { payment, tickets: await tx.ticket.findMany({ where: { orderId: payment.orderId } }) };
      if (payment.order.status !== 'PENDING' || (payment.order.expiresAt && payment.order.expiresAt <= new Date())) throw conflict('Pedido expirado ou já processado');
      const updated = await tx.payment.update({ where: { id: payment.id }, data: { status: 'CONFIRMED', confirmedAt: new Date() } });
      await tx.order.update({ where: { id: payment.orderId }, data: { status: 'ISSUED', paidAt: new Date() } });
      const tickets = await issue(tx, payment.order);
      return { payment: updated, tickets };
    }, { isolationLevel: 'Serializable' });
  }

  return {
    async initiate(actor, orderId, method, phoneNumber) {
      const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order) throw notFound('Pedido não encontrado');
      if (order.userId !== actor.id) throw forbidden();
      if (order.status !== 'PENDING' || (order.expiresAt && order.expiresAt <= new Date())) throw conflict('Pedido expirado ou já processado');
      if (!['sandbox', 'appypay'].includes(env.PAYMENT_PROVIDER)) throw conflict('Fornecedor de pagamentos desconhecido.');
      if (env.PAYMENT_PROVIDER !== 'sandbox') throw conflict('O gateway configurado ainda não está ligado. Use sandbox até concluir a integração do fornecedor.');
      const existing = await prisma.payment.findFirst({ where: { orderId, status: 'INITIATED' }, orderBy: { createdAt: 'desc' } });
      if (existing) return { payment: existing, sandbox: env.PAYMENT_PROVIDER === 'sandbox' };
      const idempotencyKey = randomBytes(8).readBigUInt64BE().toString(36).toUpperCase().padStart(13, '0').slice(-15);
      const payment = await prisma.payment.create({ data: {
        orderId, method, amountKz: order.totalKz, provider: env.PAYMENT_PROVIDER,
        providerRef: env.PAYMENT_PROVIDER === 'sandbox' ? `sandbox-${randomBytes(8).toString('hex')}` : null,
        idempotencyKey,
      } });
      if (env.PAYMENT_PROVIDER === 'sandbox') return { payment, sandbox: true };
      if (env.PAYMENT_PROVIDER !== 'appypay') throw conflict('Fornecedor de pagamentos desconhecido.');
      try {
        const details = await appyPay.createCharge({ payment, order, method, phoneNumber });
        const updated = await prisma.payment.update({ where: { id: payment.id }, data: { providerRef: details.providerRef, reference: details.entity && details.reference ? `${details.entity} ${details.reference}` : details.reference } });
        return { payment: updated, sandbox: false, dueDate: details.dueDate };
      } catch (error) {
        await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
        throw error;
      }
    },

    async confirmSandbox(actor, paymentId) {
      if (env.PAYMENT_PROVIDER !== 'sandbox') throw forbidden('Confirmação de sandbox desativada');
      const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
      if (!payment) throw notFound('Pagamento não encontrado');
      if (payment.order.userId !== actor.id) throw forbidden();
      return confirm(paymentId);
    },

    async receiveWebhook(body, signature) {
      if (env.PAYMENT_PROVIDER === 'appypay') return this.receiveAppyPayWebhook(body);
      if (!matchesSignature(body, signature, env.PAYMENT_WEBHOOK_SECRET)) throw forbidden('Assinatura do webhook inválida');
      const { eventId, paymentId } = body;
      if (!eventId || !paymentId) throw badRequest('Evento de pagamento inválido');
      const prior = await prisma.paymentEvent.findUnique({ where: { provider_eventId: { provider: env.PAYMENT_PROVIDER, eventId } } });
      if (prior?.processedAt) return { duplicate: true };
      await prisma.paymentEvent.upsert({ where: { provider_eventId: { provider: env.PAYMENT_PROVIDER, eventId } }, create: { provider: env.PAYMENT_PROVIDER, eventId, signatureValid: true, payload: body }, update: { signatureValid: true, payload: body } });
      const result = await confirm(paymentId, eventId);
      await prisma.paymentEvent.update({ where: { provider_eventId: { provider: env.PAYMENT_PROVIDER, eventId } }, data: { processedAt: new Date() } });
      return { ok: true, ticketCount: result.tickets.length };
    },

    async receiveAppyPayWebhook(body) {
      if (!body?.id || !body?.merchantTransactionId) throw badRequest('Notificação AppyPay inválida');
      const payment = await prisma.payment.findFirst({ where: { provider: 'appypay', idempotencyKey: body.merchantTransactionId }, include: { order: true } });
      if (!payment) throw notFound('Pagamento associado à notificação não encontrado');
      const eventId = String(body.id);
      const prior = await prisma.paymentEvent.findUnique({ where: { provider_eventId: { provider: 'appypay', eventId } } });
      if (prior?.processedAt) return { duplicate: true };
      const charge = await appyPay.getCharge(body.id);
      if (charge.merchantTransactionId !== payment.idempotencyKey || Number(charge.amount) !== payment.amountKz) {
        throw forbidden('A cobrança confirmada não corresponde ao pedido PALCO');
      }
      await prisma.paymentEvent.upsert({
        where: { provider_eventId: { provider: 'appypay', eventId } },
        create: { provider: 'appypay', eventId, signatureValid: true, payload: body },
        update: { signatureValid: true, payload: body },
      });
      const successful = charge.responseStatus?.successful === true && charge.responseStatus?.status === 'Success';
      if (successful) {
        await confirm(payment.id, eventId);
      } else {
        await prisma.payment.updateMany({ where: { id: payment.id, status: 'INITIATED' }, data: { status: 'FAILED' } });
      }
      await prisma.paymentEvent.update({ where: { provider_eventId: { provider: 'appypay', eventId } }, data: { processedAt: new Date() } });
      return { ok: true, successful };
    },

    async paymentStatus(actor, paymentId) {
      const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { order: { select: { userId: true, status: true } } } });
      if (!payment) throw notFound('Pagamento não encontrado');
      if (payment.order.userId !== actor.id) throw forbidden();
      return { status: payment.status, orderStatus: payment.order.status, reference: payment.reference };
    },

    async listTickets(actor) {
      const tickets = await prisma.ticket.findMany({ where: { order: { userId: actor.id } }, include: { orderItem: true, session: { include: { event: true, room: { include: { venue: true } } } }, seat: true, priceTier: true }, orderBy: { issuedAt: 'desc' } });
      return tickets.map((ticket) => ({ ...ticket, qrToken: signTicketCode(ticket.code, env.QR_HMAC_SECRET) }));
    },

    async orderTickets(actor, orderId) {
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) throw notFound('Pedido não encontrado');
      if (order.userId !== actor.id) throw forbidden();
      const tickets = await prisma.ticket.findMany({ where: { orderId }, include: { orderItem: true, session: { include: { event: true } }, seat: true, priceTier: true } });
      return tickets.map((ticket) => ({ ...ticket, qrToken: signTicketCode(ticket.code, env.QR_HMAC_SECRET) }));
    },
  };
}
