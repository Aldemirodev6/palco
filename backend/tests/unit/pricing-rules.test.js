import { describe, it, expect } from 'vitest';
import {
  isTierPurchasable, isSessionOnSale, promotionProblem, discountFor, feeFor, calculateTotals,
} from '../../src/modules/pricing/pricing.rules.js';

const now = new Date('2026-12-06T12:00:00Z');
const d = (iso) => new Date(iso);

describe('isTierPurchasable', () => {
  const tier = { isActive: true, availableFrom: null, availableUntil: null, quota: null, soldCount: 0 };
  it('aceita escalão ativo sem restrições', () => expect(isTierPurchasable(tier, now)).toBe(true));
  it('rejeita escalão inativo', () => expect(isTierPurchasable({ ...tier, isActive: false }, now)).toBe(false));
  it('respeita a janela de pré-venda', () => {
    expect(isTierPurchasable({ ...tier, availableFrom: d('2026-12-07T00:00:00Z') }, now)).toBe(false);
    expect(isTierPurchasable({ ...tier, availableUntil: d('2026-12-05T00:00:00Z') }, now)).toBe(false);
    expect(isTierPurchasable({ ...tier, availableFrom: d('2026-12-01T00:00:00Z'), availableUntil: d('2026-12-10T00:00:00Z') }, now)).toBe(true);
  });
  it('rejeita quota esgotada', () => {
    expect(isTierPurchasable({ ...tier, quota: 10, soldCount: 10 }, now)).toBe(false);
    expect(isTierPurchasable({ ...tier, quota: 10, soldCount: 9 }, now)).toBe(true);
  });
});

describe('isSessionOnSale', () => {
  const event = { status: 'PUBLISHED', salesOpenAt: null, salesCloseAt: null };
  const session = { status: 'SCHEDULED', startsAt: d('2026-12-20T18:00:00Z') };
  it('vende sessões futuras de eventos publicados', () => expect(isSessionOnSale(event, session, now)).toBe(true));
  it('não vende eventos em rascunho, encerrados ou arquivados', () => {
    for (const status of ['DRAFT', 'SALES_CLOSED', 'ARCHIVED']) {
      expect(isSessionOnSale({ ...event, status }, session, now)).toBe(false);
    }
  });
  it('não vende sessões canceladas nem já iniciadas', () => {
    expect(isSessionOnSale(event, { ...session, status: 'CANCELLED' }, now)).toBe(false);
    expect(isSessionOnSale(event, { ...session, startsAt: d('2026-12-06T11:00:00Z') }, now)).toBe(false);
  });
  it('respeita abertura e fecho das vendas', () => {
    expect(isSessionOnSale({ ...event, salesOpenAt: d('2026-12-07T00:00:00Z') }, session, now)).toBe(false);
    expect(isSessionOnSale({ ...event, salesCloseAt: d('2026-12-06T12:00:00Z') }, session, now)).toBe(false);
  });
});

describe('promotionProblem', () => {
  const promo = { isActive: true, eventId: null, validFrom: null, validUntil: null, maxUses: null, usedCount: 0 };
  it('aceita código válido', () => expect(promotionProblem(promo, { eventId: 'e1', now })).toBeNull());
  it('rejeita inativo, de outro evento, fora de prazo e esgotado', () => {
    expect(promotionProblem({ ...promo, isActive: false }, { eventId: 'e1', now })).toMatch(/inativo/);
    expect(promotionProblem({ ...promo, eventId: 'e2' }, { eventId: 'e1', now })).toMatch(/evento/);
    expect(promotionProblem({ ...promo, validFrom: d('2026-12-07T00:00:00Z') }, { eventId: 'e1', now })).toMatch(/ainda/);
    expect(promotionProblem({ ...promo, validUntil: d('2026-12-01T00:00:00Z') }, { eventId: 'e1', now })).toMatch(/expirado/);
    expect(promotionProblem({ ...promo, maxUses: 5, usedCount: 5 }, { eventId: 'e1', now })).toMatch(/esgotado/);
  });
});

describe('descontos, taxas e totais', () => {
  it('desconto percentual arredonda para baixo', () => {
    expect(discountFor({ type: 'PERCENT', value: 10 }, 15_005)).toBe(1_500);
    expect(discountFor({ type: 'PERCENT', value: 100 }, 8_000)).toBe(8_000);
  });
  it('desconto fixo nunca excede o subtotal', () => {
    expect(discountFor({ type: 'FIXED', value: 2_000 }, 8_000)).toBe(2_000);
    expect(discountFor({ type: 'FIXED', value: 20_000 }, 8_000)).toBe(8_000);
  });
  it('taxa em pontos-base arredonda ao Kz mais próximo', () => {
    expect(feeFor(10_000, 300)).toBe(300);
    expect(feeFor(8_333, 300)).toBe(250);
    expect(feeFor(10_000, 0)).toBe(0);
  });
  it('total = subtotal − desconto + taxa (taxa sobre o valor descontado)', () => {
    const t = calculateTotals({ subtotalKz: 16_000, promotion: { type: 'PERCENT', value: 10 }, serviceFeeBps: 300 });
    expect(t).toEqual({ subtotalKz: 16_000, discountKz: 1_600, feeKz: 432, totalKz: 14_832 });
    expect(t.totalKz).toBe(t.subtotalKz - t.discountKz + t.feeKz);
  });
  it('sem promoção nem taxa, o total é o subtotal', () => {
    expect(calculateTotals({ subtotalKz: 8_000 })).toEqual({ subtotalKz: 8_000, discountKz: 0, feeKz: 0, totalKz: 8_000 });
  });
  it('devolve sempre inteiros', () => {
    const t = calculateTotals({ subtotalKz: 7_777, promotion: { type: 'PERCENT', value: 15 }, serviceFeeBps: 175 });
    expect(Object.values(t).every(Number.isInteger)).toBe(true);
  });
});
