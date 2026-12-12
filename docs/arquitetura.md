# Arquitetura do PALCO

## 1. Visão geral

Monorepo (npm workspaces) com backend REST em Node/Express, base de dados PostgreSQL acedida via
Prisma e frontend React (SPA). Multi-companhia desde o início: toda a entidade comercial
pertence a uma `Company`.

```
Cliente (React SPA) ──HTTPS──> Proxy (nginx) ──> API Express ──> PostgreSQL
                                                   │
                                                   ├── Provedor de pagamentos (webhooks assinados)
                                                   └── SMTP (envio de ingressos)
```

## 2. Camadas do backend

`rota → controller → service → repository`

- **routes:** declaram endpoints, aplicam autenticação, RBAC e validação (Zod).
- **controller:** traduz HTTP para chamadas ao service; não tem regra de negócio.
- **service:** regras de negócio, transações, orquestração.
- **repository:** único ponto de acesso ao Prisma.
- **shared:** erros, dinheiro, tokens, utilitários puros (fáceis de testar com Vitest).

Cada módulo vive em `backend/src/modules/<nome>/`.

## 3. Módulos

auth, users, companies, venues (teatros/salas/lugares), events (eventos/sessões), pricing,
orders (carrinho/pedidos), payments, tickets (emissão/QR/PDF), validation (scanner),
box-office (bilheteira/caixa), reports (dashboard/exportações), health.

## 4. Perfis (RBAC)

| Perfil | Âmbito |
|---|---|
| ADMIN | Plataforma inteira |
| EVENT_MANAGER | Eventos, salas, preços e relatórios da sua companhia |
| BOX_OFFICE | Vendas presenciais e caixa |
| VALIDATOR | Scanner e consulta de estado de ingressos |
| CUSTOMER | Catálogo, compras e os seus ingressos |

Permissões são verificadas no backend em cada rota, com filtro por `companyId`.

## 5. Fluxo de compra

1. Cliente escolhe sessão e lugares → `SeatHold` temporário (expira em `SEAT_HOLD_MINUTES`).
2. Checkout cria `Order` (`PENDING`); o backend recalcula preços (nunca confia no frontend).
3. Pagamento iniciado; o provedor notifica por webhook assinado (idempotente).
4. Pagamento confirmado → transação: `Order = PAID`, criação dos `Ticket` e de tokens QR.
5. Envio por email / PDF para download.
6. Na entrada, o scanner valida o token no servidor com `UPDATE` atómico.

## 6. Estados

- **Order:** PENDING → PAID → ISSUED; ramos EXPIRED, CANCELLED, REFUNDED.
- **Payment:** INITIATED → CONFIRMED | FAILED | REFUNDED.
- **Ticket:** VALID → USED | CANCELLED.

## 7. Segurança (princípios)

- Palavras-passe com bcrypt; refresh tokens guardados com hash e rotação.
- Segredos só por variáveis de ambiente, validadas com Zod no arranque.
- QR contém apenas token opaco assinado; sem dados pessoais.
- Rate-limit global e específico em login e validação.
- Helmet, CORS restrito, limite de tamanho do corpo, logs com redação de dados sensíveis.
- Dinheiro em inteiros (Kz).
- Auditoria de operações sensíveis (`AuditLog`).

## 8. Estratégia de testes

Vitest (unitário), Supertest (integração com PostgreSQL de teste), testes de concorrência
(`Promise.all`), Playwright (E2E), k6 (carga), CI no GitHub Actions com relatório de cobertura.
