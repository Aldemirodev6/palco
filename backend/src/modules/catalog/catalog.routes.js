import { Router } from 'express';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import { listQuery } from './catalog.schemas.js';

/** Rotas públicas (sem autenticação). A disponibilidade de lugares muda rápido: sem cache. */
export function catalogRoutes({ catalogService: svc }) {
  const r = Router();

  r.get('/categories', asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ categories: await svc.listCategories() });
  }));

  r.get('/events', validate({ query: listQuery }), asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'public, max-age=30');
    res.json(await svc.listEvents(req.query));
  }));

  r.get('/events/:id', validate({ params: uuidParams }), asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ event: await svc.getEvent(req.params.id) });
  }));

  r.get('/sessions/:id/seats', validate({ params: uuidParams }), asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await svc.getSeatMap(req.params.id));
  }));

  return r;
}
