import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { asyncHandler } from '../../shared/http.js';
import { uuidParams } from '../../shared/schemas.js';
import * as s from './venues.schemas.js';

const staff = authorize('ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR');
const manage = authorize('ADMIN', 'EVENT_MANAGER');

export function venuesRoutes({ venuesService: svc, env }) {
  const r = Router();
  r.use(authenticate(env));

  r.get('/', staff, validate({ query: s.listQuery }),
    asyncHandler(async (req, res) => res.json(await svc.listVenues(req.user, req.query))));
  r.post('/', manage, validate({ body: s.createVenueBody }),
    asyncHandler(async (req, res) => res.status(201).json({ venue: await svc.createVenue(req.user, req.body) })));
  r.get('/:id', staff, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => res.json({ venue: await svc.getVenue(req.user, req.params.id) })));
  r.patch('/:id', manage, validate({ params: uuidParams, body: s.updateVenueBody }),
    asyncHandler(async (req, res) => res.json({ venue: await svc.updateVenue(req.user, req.params.id, req.body) })));
  r.delete('/:id', manage, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => { await svc.deleteVenue(req.user, req.params.id); res.status(204).end(); }));
  r.post('/:id/rooms', manage, validate({ params: uuidParams, body: s.createRoomBody }),
    asyncHandler(async (req, res) => res.status(201).json({ room: await svc.createRoom(req.user, req.params.id, req.body) })));
  return r;
}

export function roomsRoutes({ venuesService: svc, env }) {
  const r = Router();
  r.use(authenticate(env));

  r.get('/:id', staff, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => res.json({ room: await svc.getRoom(req.user, req.params.id) })));
  r.patch('/:id', manage, validate({ params: uuidParams, body: s.updateRoomBody }),
    asyncHandler(async (req, res) => res.json({ room: await svc.updateRoom(req.user, req.params.id, req.body) })));
  r.get('/:id/seats', staff, validate({ params: uuidParams }),
    asyncHandler(async (req, res) => res.json({ seats: await svc.listSeats(req.user, req.params.id) })));
  r.post('/:id/seats/generate', manage, validate({ params: uuidParams, body: s.generateSeatsBody }),
    asyncHandler(async (req, res) => res.status(201).json(await svc.generateSeats(req.user, req.params.id, req.body))));
  r.patch('/:id/seats/:seatId', manage, validate({ params: s.seatParams, body: s.updateSeatBody }),
    asyncHandler(async (req, res) =>
      res.json({ seat: await svc.updateSeat(req.user, req.params.id, req.params.seatId, req.body) })));
  return r;
}
