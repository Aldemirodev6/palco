import { companyFilter } from '../../shared/permissions.js';

export function createReportsService({ prisma }) {
  return {
    async dashboard(actor, { from, to }) {
      const eventFilter = actor.role === 'ADMIN' ? {} : { companyId: actor.companyId };
      const time = { gte: from, lte: to };
      const orderWhere = { ...eventFilter, status: { in: ['PAID', 'ISSUED', 'REFUNDED'] }, createdAt: time };
      const [orders, ticketCount, sessions, recentOrders] = await Promise.all([
        prisma.order.findMany({ where: orderWhere, select: { id: true, totalKz: true, status: true, channel: true, createdAt: true } }),
        prisma.ticket.count({ where: { order: { ...eventFilter, status: { in: ['PAID', 'ISSUED'] }, createdAt: time } } }),
        prisma.eventSession.findMany({ where: { event: eventFilter, startsAt: time }, include: { event: true, tickets: { where: { status: { not: 'CANCELLED' } }, select: { id: true } } }, orderBy: { startsAt: 'asc' }, take: 50 }),
        prisma.order.findMany({ where: orderWhere, orderBy: { createdAt: 'desc' }, take: 10, include: { session: { include: { event: true } } } }),
      ]);
      const paid = orders.filter((order) => ['PAID', 'ISSUED'].includes(order.status));
      const byDay = new Map();
      for (const order of paid) {
        const day = order.createdAt.toISOString().slice(0, 10);
        const entry = byDay.get(day) ?? { date: day, revenueKz: 0, orders: 0 };
        entry.revenueKz += order.totalKz;
        entry.orders += 1;
        byDay.set(day, entry);
      }
      return {
        totals: { revenueKz: paid.reduce((sum, order) => sum + order.totalKz, 0), orders: paid.length, tickets: ticketCount, sessions: sessions.length },
        salesByDay: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
        sessions: sessions.map((session) => ({ id: session.id, title: session.event.title, startsAt: session.startsAt, ticketsSold: session.tickets.length, capacity: session.capacity })),
        recentOrders: recentOrders.map((order) => ({ code: order.code, event: order.session.event.title, totalKz: order.totalKz, status: order.status, createdAt: order.createdAt })),
      };
    },
    async salesCsv(actor, { from, to }) {
      const orders = await prisma.order.findMany({ where: { ...companyFilter(actor), status: { in: ['PAID', 'ISSUED', 'REFUNDED'] }, createdAt: { gte: from, lte: to } }, orderBy: { createdAt: 'asc' }, include: { session: { include: { event: true } }, payments: true } });
      const quote = (value) => {
        const text = String(value ?? '');
        const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
        return `"${safe.replaceAll('"', '""')}"`;
      };
      const lines = [['Código', 'Evento', 'Canal', 'Estado', 'Subtotal Kz', 'Desconto Kz', 'Taxa Kz', 'Total Kz', 'Criado em'].map(quote).join(';')];
      for (const order of orders) lines.push([order.code, order.session.event.title, order.channel, order.status, order.subtotalKz, order.discountKz, order.feeKz, order.totalKz, order.createdAt.toISOString()].map(quote).join(';'));
      return `\uFEFF${lines.join('\r\n')}`;
    },
  };
}
