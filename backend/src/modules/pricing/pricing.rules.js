/** Regras de preço e vendas — funções puras (sem base de dados). Valores em Kz inteiros. */

export function isTierPurchasable(tier, now = new Date()) {
  if (!tier.isActive) return false;
  if (tier.availableFrom && now < tier.availableFrom) return false;
  if (tier.availableUntil && now > tier.availableUntil) return false;
  if (tier.quota != null && tier.soldCount >= tier.quota) return false;
  return true;
}

export function isSessionOnSale(event, session, now = new Date()) {
  if (event.status !== 'PUBLISHED') return false;
  if (session.status !== 'SCHEDULED') return false;
  if (session.startsAt <= now) return false;
  if (event.salesOpenAt && now < event.salesOpenAt) return false;
  if (event.salesCloseAt && now >= event.salesCloseAt) return false;
  return true;
}

/** Devolve o motivo pelo qual a promoção não se aplica, ou null se for válida. */
export function promotionProblem(promo, { eventId, now = new Date() } = {}) {
  if (!promo.isActive) return 'Código inativo';
  if (promo.eventId && promo.eventId !== eventId) return 'Código não se aplica a este evento';
  if (promo.validFrom && now < promo.validFrom) return 'Código ainda não é válido';
  if (promo.validUntil && now > promo.validUntil) return 'Código expirado';
  if (promo.maxUses != null && promo.usedCount >= promo.maxUses) return 'Código esgotado';
  return null;
}

/** Percentagem arredondada para baixo; valor fixo nunca excede o subtotal. */
export function discountFor(promo, subtotalKz) {
  if (promo.type === 'PERCENT') return Math.floor((subtotalKz * promo.value) / 100);
  return Math.min(promo.value, subtotalKz);
}

/** Taxa de serviço em pontos-base (100 = 1%), arredondada ao Kz mais próximo. */
export function feeFor(baseKz, serviceFeeBps) {
  return Math.round((baseKz * serviceFeeBps) / 10_000);
}

/** total = subtotal − desconto + taxa (a taxa incide sobre o valor já descontado). */
export function calculateTotals({ subtotalKz, promotion = null, serviceFeeBps = 0 }) {
  const discountKz = promotion ? discountFor(promotion, subtotalKz) : 0;
  const feeKz = feeFor(subtotalKz - discountKz, serviceFeeBps);
  return { subtotalKz, discountKz, feeKz, totalKz: subtotalKz - discountKz + feeKz };
}
