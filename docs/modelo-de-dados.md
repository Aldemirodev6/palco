# Modelo de dados (Fase 3)

Fonte da verdade: `backend/prisma/schema.prisma`. Restrições extra: `backend/prisma/sql/constraints.sql`.

## Diagrama (resumo)

```mermaid
erDiagram
  Company ||--o{ User : tem
  Company ||--o{ Venue : tem
  Company ||--o{ Event : organiza
  Venue ||--o{ Room : tem
  Room ||--o{ Seat : tem
  Event ||--o{ EventSession : tem
  EventSession ||--o{ PriceTier : define
  EventSession ||--o{ SeatHold : reserva
  EventSession ||--o{ Order : recebe
  Order ||--o{ OrderItem : contém
  Order ||--o{ Payment : paga
  Order ||--o{ Ticket : emite
  Ticket ||--o{ TicketScan : validado
  User ||--o{ CashRegister : abre
  CashRegister ||--o{ Order : agrupa
```

## Garantias na base de dados

| Regra | Mecanismo |
|---|---|
| Um lugar, uma reserva ativa por sessão | Índice único parcial `SeatHold_active_unique` (`releasedAt IS NULL`) |
| Um lugar, um ingresso não cancelado por sessão | Índice único parcial `Ticket_seat_active_unique` |
| Um pedido, um pagamento confirmado | Índice único parcial `Payment_confirmed_unique` |
| Webhook processado uma só vez | `@@unique([provider, eventId])` em `PaymentEvent` |
| Pedido de pagamento repetido | `Payment.idempotencyKey` único |
| Uma caixa aberta por funcionário | Índice único parcial `CashRegister_open_unique` |
| Lotação nunca excedida | `CHECK soldCount <= capacity` (+ `UPDATE` condicional no serviço) |
| Totais coerentes | `CHECK totalKz = subtotalKz - discountKz + feeKz` |
| Validação sem entradas duplicadas | `UPDATE Ticket SET status='USED' WHERE status='VALID'` (Fase 9) |

## Reservas expiradas

O índice único considera ativas as reservas com `releasedAt IS NULL`. Antes de reservar, o serviço
liberta (`releasedAt = now()`) as reservas com `expiresAt < now()` na mesma transação. Um job
periódico faz a mesma limpeza para os pedidos `PENDING` expirados.

## Criar as migrações (uma só vez)

O Prisma gera a migração inicial a partir do schema; as constraints vão numa segunda migração.

```bash
npm run db:up
npm run db:migrate -- --name init                       # cria a migração inicial
npm run db:migrate -- --create-only --name constraints  # cria uma migração vazia
# copiar o conteúdo de backend/prisma/sql/constraints.sql para o migration.sql criado
npm run db:migrate                                      # aplica
npm run db:seed                                         # categorias + administrador
npm run db:seed:demo                                    # dados fictícios (nunca em produção)
```

Fazer commit da pasta `backend/prisma/migrations/`.

## Testes de integridade

```bash
npm run db:test:up
DATABASE_URL=postgresql://palco_test:palco_test@localhost:5433/palco_test npm run db:deploy
DATABASE_URL=postgresql://palco_test:palco_test@localhost:5433/palco_test npm run test:db
```

## Dados reais vs. demonstração

`seed.js` cria apenas dados reais mínimos. `seed.demo.js` cria dados marcados com `[DEMO]`
(companhia, utilizadores `@demo.palco.local`, sala de 96 lugares, evento, preços fictícios) e
recusa-se a correr com `NODE_ENV=production`.
