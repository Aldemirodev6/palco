import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';

import { healthRoutes } from './modules/health/health.routes.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { forbidden } from './shared/errors.js';
import { createMailer } from './shared/mailer.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { createUsersService } from './modules/users/users.service.js';
import { usersRoutes } from './modules/users/users.routes.js';
import { createCompaniesService } from './modules/companies/companies.service.js';
import { companiesRoutes } from './modules/companies/companies.routes.js';
import { createVenuesService } from './modules/venues/venues.service.js';
import { venuesRoutes, roomsRoutes } from './modules/venues/venues.routes.js';
import { createEventsService } from './modules/events/events.service.js';
import { eventsRoutes } from './modules/events/events.routes.js';
import { createSessionsService } from './modules/sessions/sessions.service.js';
import { sessionsRoutes, priceTiersRoutes } from './modules/sessions/sessions.routes.js';
import { createPromotionsService } from './modules/promotions/promotions.service.js';
import { promotionsRoutes } from './modules/promotions/promotions.routes.js';
import { createCatalogService } from './modules/catalog/catalog.service.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { createOrdersService } from './modules/orders/orders.service.js';
import { ordersRoutes } from './modules/orders/orders.routes.js';
import { createPaymentsService } from './modules/payments/payments.service.js';
import { paymentsRoutes } from './modules/payments/payments.routes.js';
import { createValidationService } from './modules/validation/validation.service.js';
import { validationRoutes } from './modules/validation/validation.routes.js';
import { createReportsService } from './modules/reports/reports.service.js';
import { reportsRoutes } from './modules/reports/reports.routes.js';
import { createBoxOfficeService } from './modules/box-office/box-office.service.js';
import { boxOfficeRoutes } from './modules/box-office/box-office.routes.js';

/**
 * Fábrica da aplicação Express (sem abrir porta) — facilita testes com Supertest.
 * @param {{ env: object, logger: import('pino').Logger, prisma?: object, mailer?: object }} deps
 */
export function createApp({ env, logger, prisma, mailer }) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // atrás de proxy/HTTPS (nginx) em produção

  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Permite ferramentas sem Origin (curl, server-to-server) e origens configuradas.
        if (!origin || env.CORS_ORIGINS.includes(origin)) return cb(null, true);
        return cb(forbidden('Origem não permitida pelo CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Limite global básico; limites mais rígidos (login, validação) entram nas fases seguintes.
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: env.NODE_ENV === 'test' ? 10_000 : 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Demasiados pedidos. Tente mais tarde.' } },
    }),
  );

  const mail = mailer ?? createMailer({ env, logger });
  const authService = createAuthService({ prisma, env, mailer: mail });
  const usersService = createUsersService({ prisma, env, authService });
  const companiesService = createCompaniesService({ prisma });
  const venuesService = createVenuesService({ prisma });
  const eventsService = createEventsService({ prisma });
  const sessionsService = createSessionsService({ prisma });
  const promotionsService = createPromotionsService({ prisma });
  const catalogService = createCatalogService({ prisma });
  const ordersService = createOrdersService({ prisma, env });
  const paymentsService = createPaymentsService({ prisma, env });
  const validationService = createValidationService({ prisma, env });
  const reportsService = createReportsService({ prisma });
  const boxOfficeService = createBoxOfficeService({ prisma, env });

  app.use('/api/v1', healthRoutes({ prisma }));
  app.use('/api/v1/auth', authRoutes({ authService, env }));
  app.use('/api/v1/users', usersRoutes({ usersService, env }));
  app.use('/api/v1/companies', companiesRoutes({ companiesService, env }));
  app.use('/api/v1/venues', venuesRoutes({ venuesService, env }));
  app.use('/api/v1/rooms', roomsRoutes({ venuesService, env }));
  app.use('/api/v1/events', eventsRoutes({ eventsService, sessionsService, env }));
  app.use('/api/v1/sessions', sessionsRoutes({ sessionsService, env }));
  app.use('/api/v1/price-tiers', priceTiersRoutes({ sessionsService, env }));
  app.use('/api/v1/promotions', promotionsRoutes({ promotionsService, env }));
  app.use('/api/v1/catalog', catalogRoutes({ catalogService }));
  app.use('/api/v1/orders', ordersRoutes({ ordersService, env }));
  app.use('/api/v1/payments', paymentsRoutes({ paymentsService, env }));
  app.use('/api/v1/validation', validationRoutes({ validationService, env }));
  app.use('/api/v1/reports', reportsRoutes({ reportsService, env }));
  app.use('/api/v1/box-office', boxOfficeRoutes({ boxOfficeService, env }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
