import { describe, it, expect } from 'vitest';
import { AppError, badRequest, unauthorized, forbidden, notFound, conflict } from '../../src/shared/errors.js';

describe('erros de aplicação', () => {
  it.each([
    [badRequest, 400, 'BAD_REQUEST'],
    [unauthorized, 401, 'UNAUTHORIZED'],
    [forbidden, 403, 'FORBIDDEN'],
    [notFound, 404, 'NOT_FOUND'],
    [conflict, 409, 'CONFLICT'],
  ])('%o tem o estado HTTP e código corretos', (factory, status, code) => {
    const err = factory();
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(status);
    expect(err.code).toBe(code);
  });
});
