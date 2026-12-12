# API PALCO — v1 (Fase 4)

Base: `/api/v1`. Respostas de erro: `{ "error": { "code", "message", "details?" } }`.
Autenticação: `Authorization: Bearer <accessToken>` (15 min). O refresh token vive num cookie
`palco_rt` httpOnly (path `/api/v1/auth`), com rotação a cada utilização.

## Autenticação (`/auth`)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| POST | `/auth/register` | público | Cria cliente e envia email de verificação |
| POST | `/auth/login` | público | Devolve `accessToken` + cookie de refresh |
| POST | `/auth/refresh` | cookie | Rotaciona o refresh token (reutilização revoga todas as sessões) |
| POST | `/auth/logout` | cookie | Revoga a sessão atual |
| GET | `/auth/me` | autenticado | Dados do utilizador |
| POST | `/auth/verify-email` | público | `{ token }` — uso único, expira em 24 h |
| POST | `/auth/forgot-password` | público | Resposta igual exista ou não o email |
| POST | `/auth/reset-password` | público | `{ token, password }` — revoga todas as sessões |
| POST | `/auth/change-password` | autenticado | Revoga as outras sessões e devolve nova |
| GET | `/auth/sessions` | autenticado | Sessões ativas |
| DELETE | `/auth/sessions/:id` | autenticado | Revoga uma sessão |

Proteções: rate-limit nas rotas sensíveis, bloqueio da conta após `LOGIN_MAX_ATTEMPTS` falhas
(`LOGIN_LOCK_MINUTES`), tempo de resposta equalizado para emails inexistentes.

## Utilizadores (`/users`)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/users` | ADMIN, EVENT_MANAGER | Lista paginada (`page`, `pageSize`, `role`, `companyId`, `q`); gestor só vê a sua companhia |
| POST | `/users` | ADMIN, EVENT_MANAGER | Cria staff e envia convite. Gestor só cria BOX_OFFICE/VALIDATOR na sua companhia |
| GET | `/users/:id` | próprio ou quem o gere | Detalhe |
| PATCH | `/users/:id` | ADMIN, EVENT_MANAGER | `name`, `phone`, `isActive`; `role`/`companyId` só ADMIN. Desativar revoga sessões |
| PATCH | `/users/me` | autenticado | `name`, `phone` |

## Companhias (`/companies`)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/companies` | staff | ADMIN: todas; restantes: apenas a sua |
| POST | `/companies` | ADMIN | Cria (slug automático se omitido) |
| GET | `/companies/:id` | ADMIN ou membro | Detalhe |
| PATCH | `/companies/:id` | ADMIN, EVENT_MANAGER da companhia | Gestor não altera `isActive` |

## Locais, salas e lugares

Leitura: ADMIN, EVENT_MANAGER, BOX_OFFICE, VALIDATOR (da própria companhia). Escrita: ADMIN, EVENT_MANAGER.
O ADMIN indica `companyId` ao criar; o gestor usa sempre a sua.

| Método | Rota | Descrição |
|---|---|---|
| GET/POST | `/venues` | Lista (`q`, `companyId`) / cria local |
| GET/PATCH/DELETE | `/venues/:id` | Detalhe com salas / edita / elimina (sem salas) |
| POST | `/venues/:id/rooms` | Cria sala `{ name, capacity, hasNumberedSeats }` |
| GET/PATCH | `/rooms/:id` | Detalhe (contagem VIP/NORMAL) / edita |
| GET | `/rooms/:id/seats` | Lugares da sala |
| POST | `/rooms/:id/seats/generate` | `{ rows: [{ row, seats, type }], replace? }` — cria o mapa de uma vez e fixa a capacidade. Recusa substituir lugares com reservas/vendas |
| PATCH | `/rooms/:id/seats/:seatId` | `type`, `isActive` (não desativa lugares com ingressos futuros) |

## Eventos, sessões e preços

| Método | Rota | Descrição |
|---|---|---|
| GET/POST | `/events` | Lista (`status`, `q`) / cria em rascunho |
| GET/PATCH/DELETE | `/events/:id` | Detalhe / edita (não se arquivado) / elimina só sem reservas ou vendas |
| POST | `/events/:id/status` | `{ status }`: DRAFT→PUBLISHED→SALES_CLOSED→ARCHIVED. Publicar exige sessão futura com preço ativo |
| GET/POST | `/events/:id/sessions` | Lista / cria `{ roomId, startsAt, endsAt?, capacity?, serviceFeeBps? }` |
| PATCH/DELETE | `/sessions/:id` | Reagendar, cancelar (`status: CANCELLED`) / eliminar só sem reservas |
| GET/POST | `/sessions/:id/price-tiers` | Escalões `{ name, seatType, priceKz, isPresale, availableFrom, availableUntil, quota }` |
| PATCH/DELETE | `/price-tiers/:id` | Edita / elimina (se já usado em pedidos, desativar) |
| GET/POST | `/promotions` | Códigos `{ code, type PERCENT|FIXED, value, eventId?, maxUses?, validFrom?, validUntil? }` |
| PATCH/DELETE | `/promotions/:id` | Edita (ativar/desativar) / elimina se nunca usado |

Salas numeradas exigem `seatType` em cada escalão; salas de lotação livre não o usam.

## Catálogo público (sem autenticação)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/catalog/categories` | Categorias |
| GET | `/catalog/events` | Eventos publicados com sessões futuras (`q`, `category`, `from`, `to`, paginação), ordenados pela próxima sessão. Inclui `fromPriceKz` e `onSale` |
| GET | `/catalog/events/:id` | Detalhe com sessões, local e escalões (`purchasable`) |
| GET | `/catalog/sessions/:id/seats` | Mapa de lugares `AVAILABLE`/`HELD`/`SOLD` e preço por tipo (sem cache) |

## Regras de preço (`pricing.rules.js`)

Valores em Kz inteiros. `total = subtotal − desconto + taxa`. Desconto percentual arredondado para
baixo; desconto fixo limitado ao subtotal; taxa de serviço (pontos-base) sobre o valor já
descontado, arredondada ao Kz mais próximo. A BD reforça a identidade com um `CHECK`.

## Saúde

`GET /health` (processo) e `GET /health/ready` (base de dados).

## Limitações conhecidas

- O access token é stateless: um utilizador desativado mantém o token até 15 min.
- O logótipo da companhia e o cartaz do evento são URLs; o upload de ficheiros fica para uma fase posterior.
- A emissão de PDF está por preparar; os ingressos têm QR e impressão pela página do navegador.

## Vendas, pagamentos e ingressos

### Pedidos (`/orders`)

Todas as rotas requerem autenticação. `POST /orders` recebe `sessionId`, `items` e opcionalmente `promotionCode` e dados do cliente. Cada item tem `priceTierId` e uma quantidade ou `seatIds`. A API valida novamente a sessão, lugares, quotas e preço; os lugares numerados ficam retidos durante `SEAT_HOLD_MINUTES`. `GET /orders` lista os pedidos da conta, `GET /orders/:id` mostra um pedido próprio e `POST /orders/:id/cancel` liberta uma reserva pendente.

### Pagamentos (`/payments`)

- `POST /payments` recebe `{ orderId, method }`, com `MULTICAIXA_EXPRESS`, `REFERENCE` ou `BANK_TRANSFER` para venda online.
- Quando `PAYMENT_PROVIDER=sandbox`, `POST /payments/:id/sandbox-confirm` simula a confirmação e emite os ingressos. Este endpoint não cobra dinheiro.
- `POST /payments/webhook` recebe `{ eventId, paymentId }`; valida `x-palco-signature` como HMAC-SHA256 hex de `JSON.stringify(body)`. O evento processa-se uma só vez.
- `GET /payments/tickets` lista ingressos do cliente; `GET /payments/orders/:id/tickets` lista os de um pedido próprio.

Cada ingresso tem um identificador aleatório e um token QR assinado com `QR_HMAC_SECRET`. O token não contém dados pessoais. A validação altera `VALID` para `USED` atomicamente.

### Scanner (`/validation`)

`GET /validation/sessions` lista sessões relevantes para a companhia. `POST /validation/sessions/:id/scan` recebe `{ token, device? }` e devolve `VALID`, `ALREADY_USED`, `CANCELLED`, `WRONG_SESSION`, `INVALID_SIGNATURE` ou `NOT_FOUND`. Disponível para ADMIN, EVENT_MANAGER e VALIDATOR.

### Bilheteira (`/box-office`)

- `GET /box-office/current`, `POST /box-office/open` e `POST /box-office/:id/close` gerem a caixa e a contagem do turno.
- `POST /box-office/sales` regista venda imediata por `CASH` ou `POS_TERMINAL`, atualiza lotação e emite ingressos.

Disponível para ADMIN, EVENT_MANAGER e BOX_OFFICE. Cada funcionário só fecha o seu próprio caixa.

### Relatórios (`/reports`)

`GET /reports/dashboard?from=&to=` agrega receita, pedidos, ingressos, sessões e vendas por dia. `GET /reports/sales.csv?from=&to=` exporta as vendas. Disponível para ADMIN e EVENT_MANAGER; os gestores ficam limitados à sua companhia.

## Integração AppyPay

O modo local (`PAYMENT_PROVIDER=sandbox`) simula pagamentos sem cobrança real. Para a AppyPay, define `PAYMENT_PROVIDER=appypay`, `APPYPAY_ENV=sandbox` ou `production`, `APPYPAY_CLIENT_ID`, `APPYPAY_CLIENT_SECRET`, `APPYPAY_GPO_KEY` e/ou `APPYPAY_REF_KEY`; configura o webhook do portal para `POST /api/v1/payments/webhook`. O Multicaixa Express exige telefone no checkout. O backend consulta a cobrança diretamente na AppyPay antes de emitir ingressos e associa o `merchantTransactionId` ao pagamento interno.

O endpoint `/charges`, os campos de autenticação OAuth2, GPO/REF e a consulta de estado seguem a [documentação oficial AppyPay sobre cobranças](https://suporte-appypay.freshdesk.com/support/solutions/articles/501000385502-criar-uma-cobranca-charge-na-api-appypay-gpo-e-refer%C3%AAncia), [autenticação](https://suporte-appypay.freshdesk.com/support/solutions/articles/501000385501-autenticac%C3%A3o-na-api-appypay-obtenc%C3%A3o-do-token-de-acesso-oauth2-client-credentials) e [webhooks](https://suporte-appypay.freshdesk.com/support/solutions/articles/501000385505-como-validar-a-assinatura-do-webhook). As credenciais de sandbox e produção são independentes; nunca uses valores de exemplo no `.env` real.
