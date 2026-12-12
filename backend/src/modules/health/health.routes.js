import { Router } from 'express';

export function healthRoutes({ prisma } = {}) {
  const router = Router();

  // Liveness: o processo está vivo.
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'palco-api',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness: a base de dados responde.
  router.get('/health/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready', database: 'up' });
    } catch {
      res.status(503).json({ status: 'unavailable', database: 'down' });
    }
  });

  return router;
}
