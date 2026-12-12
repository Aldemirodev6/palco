import './config/dotenv.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createPrisma } from './config/prisma.js';
import { createApp } from './app.js';

const env = loadEnv();
const logger = createLogger({ nodeEnv: env.NODE_ENV });
const prisma = createPrisma(env);
const app = createApp({ env, logger, prisma });

async function expirePendingOrders() {
  const now = new Date();
  const expired = await prisma.order.findMany({
    where: { status: 'PENDING', expiresAt: { lte: now } },
    select: { id: true, promotionId: true },
    take: 500,
  });
  for (const order of expired) {
    await prisma.$transaction(async (tx) => {
      const result = await tx.order.updateMany({ where: { id: order.id, status: 'PENDING' }, data: { status: 'EXPIRED' } });
      if (!result.count) return;
      await tx.seatHold.updateMany({ where: { orderId: order.id, releasedAt: null }, data: { releasedAt: now } });
      if (order.promotionId) await tx.promotion.updateMany({ where: { id: order.promotionId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
    });
  }
}

expirePendingOrders().catch((error) => logger.error({ err: error }, 'Falha ao expirar pedidos'));
const maintenance = setInterval(() => {
  expirePendingOrders().catch((error) => logger.error({ err: error }, 'Falha ao expirar pedidos'));
}, 60_000);

const server = app.listen(env.PORT, () => {
  logger.info(`PALCO API a correr em http://localhost:${env.PORT}/api/v1/health`);
});

function shutdown(signal) {
  logger.info({ signal }, 'A encerrar servidor...');
  clearInterval(maintenance);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
