-- PALCO: restrições de integridade que o Prisma não gera.
-- Aplicar numa migração dedicada (ver docs/modelo-de-dados.md).

-- 1. Um lugar só pode ter UMA reserva temporária ativa por sessão.
CREATE UNIQUE INDEX "SeatHold_active_unique"
  ON "SeatHold" ("sessionId", "seatId")
  WHERE "releasedAt" IS NULL;

-- 2. Um lugar só pode ter UM ingresso não cancelado por sessão (impede venda dupla).
CREATE UNIQUE INDEX "Ticket_seat_active_unique"
  ON "Ticket" ("sessionId", "seatId")
  WHERE "seatId" IS NOT NULL AND "status" <> 'CANCELLED';

-- 3. Um pedido só pode ter UM pagamento confirmado (impede pagamento duplicado).
CREATE UNIQUE INDEX "Payment_confirmed_unique"
  ON "Payment" ("orderId")
  WHERE "status" = 'CONFIRMED';

-- 4. Um funcionário só pode ter UMA caixa aberta.
CREATE UNIQUE INDEX "CashRegister_open_unique"
  ON "CashRegister" ("userId")
  WHERE "status" = 'OPEN';

-- 5. Capacidade nunca ultrapassada (lotação livre).
ALTER TABLE "EventSession"
  ADD CONSTRAINT "EventSession_capacity_check"
  CHECK ("capacity" >= 0 AND "soldCount" >= 0 AND "soldCount" <= "capacity");

ALTER TABLE "PriceTier"
  ADD CONSTRAINT "PriceTier_values_check"
  CHECK ("priceKz" >= 0 AND "soldCount" >= 0 AND ("quota" IS NULL OR "soldCount" <= "quota"));

-- 6. Valores monetários coerentes.
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_amounts_check"
  CHECK ("subtotalKz" >= 0 AND "discountKz" >= 0 AND "feeKz" >= 0
         AND "totalKz" = "subtotalKz" - "discountKz" + "feeKz" AND "totalKz" >= 0);

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_values_check"
  CHECK ("quantity" > 0 AND "unitPriceKz" >= 0);

ALTER TABLE "Payment"
  ADD CONSTRAINT "Payment_amount_check" CHECK ("amountKz" > 0);

-- 7. Promoções: percentagem entre 1 e 100; utilizações dentro do limite.
ALTER TABLE "Promotion"
  ADD CONSTRAINT "Promotion_values_check"
  CHECK ("value" > 0 AND ("type" <> 'PERCENT' OR "value" <= 100)
         AND ("maxUses" IS NULL OR "usedCount" <= "maxUses"));
