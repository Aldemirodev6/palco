import { describe, it, expect } from 'vitest';
import { generateSeatsBody } from '../../src/modules/venues/venues.schemas.js';
import { createTierBody, createSessionBody } from '../../src/modules/sessions/sessions.schemas.js';
import { createBody as createEvent } from '../../src/modules/events/events.schemas.js';
import { createBody as createPromo } from '../../src/modules/promotions/promotions.schemas.js';
import { TRANSITIONS } from '../../src/modules/events/events.service.js';

describe('generateSeatsBody', () => {
  it('normaliza filas para maiúsculas e aplica NORMAL por omissão', () => {
    const v = generateSeatsBody.parse({ rows: [{ row: ' a ', seats: 12 }, { row: 'B', seats: 12, type: 'VIP' }] });
    expect(v.rows[0]).toEqual({ row: 'A', seats: 12, type: 'NORMAL' });
    expect(v.replace).toBe(false);
  });
  it('rejeita filas repetidas, inválidas e totais acima de 5000', () => {
    expect(generateSeatsBody.safeParse({ rows: [{ row: 'A', seats: 5 }, { row: 'a', seats: 5 }] }).success).toBe(false);
    expect(generateSeatsBody.safeParse({ rows: [{ row: '1', seats: 5 }] }).success).toBe(false);
    const many = Array.from({ length: 60 }, (_, i) => ({ row: String.fromCharCode(65 + (i % 26)) + (i < 26 ? '' : 'A'), seats: 100 }));
    expect(generateSeatsBody.safeParse({ rows: many }).success).toBe(false);
  });
});

describe('createTierBody', () => {
  it('exige preço inteiro em Kz e janela coerente', () => {
    expect(createTierBody.safeParse({ name: 'VIP', priceKz: 15000.5 }).success).toBe(false);
    expect(createTierBody.safeParse({ name: 'VIP', priceKz: -1 }).success).toBe(false);
    expect(
      createTierBody.safeParse({ name: 'Pré-venda', priceKz: 5000, availableFrom: '2026-12-10T00:00:00Z', availableUntil: '2026-12-01T00:00:00Z' }).success,
    ).toBe(false);
    expect(createTierBody.safeParse({ name: 'Normal', priceKz: 8000, seatType: 'NORMAL' }).success).toBe(true);
  });
});

describe('createSessionBody', () => {
  const roomId = '3f2b8c2e-5f0a-4c53-9d86-2f7a1a8d0b11';
  it('converte datas ISO e rejeita fim antes do início', () => {
    const ok = createSessionBody.parse({ roomId, startsAt: '2026-12-20T18:00:00Z' });
    expect(ok.startsAt).toBeInstanceOf(Date);
    expect(createSessionBody.safeParse({ roomId, startsAt: '2026-12-20T18:00:00Z', endsAt: '2026-12-20T17:00:00Z' }).success).toBe(false);
    expect(createSessionBody.safeParse({ roomId, startsAt: 'amanhã' }).success).toBe(false);
  });
  it('limita a taxa de serviço a 25%', () => {
    expect(createSessionBody.safeParse({ roomId, startsAt: '2026-12-20T18:00:00Z', serviceFeeBps: 2501 }).success).toBe(false);
  });
});

describe('createEvent', () => {
  it('rejeita fecho de vendas antes da abertura', () => {
    expect(createEvent.safeParse({ title: 'Peça', salesOpenAt: '2026-12-10T00:00:00Z', salesCloseAt: '2026-12-01T00:00:00Z' }).success).toBe(false);
  });
});

describe('createPromo', () => {
  it('normaliza o código e limita percentagens a 100', () => {
    expect(createPromo.parse({ code: ' natal10 ', type: 'PERCENT', value: 10 }).code).toBe('NATAL10');
    expect(createPromo.safeParse({ code: 'NATAL', type: 'PERCENT', value: 150 }).success).toBe(false);
    expect(createPromo.safeParse({ code: 'A!', type: 'FIXED', value: 500 }).success).toBe(false);
  });
});

describe('transições de estado do evento', () => {
  it('arquivado é final e rascunho só publica ou arquiva', () => {
    expect(TRANSITIONS.ARCHIVED).toEqual([]);
    expect(TRANSITIONS.DRAFT).toEqual(['PUBLISHED', 'ARCHIVED']);
    expect(TRANSITIONS.DRAFT).not.toContain('SALES_CLOSED');
  });
});
