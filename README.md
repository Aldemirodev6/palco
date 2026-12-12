# PALCO

Plataforma para venda e gestão de ingressos de teatro, espetáculos e eventos culturais. Preparada para Angola e valores em Kwanza (Kz).

## O que inclui

- Catálogo público, eventos, sessões, salas, lugares e preços.
- Contas de clientes e equipa, com permissões por função e companhia.
- Checkout com reserva temporária, cupões e recálculo de preços na API.
- Pagamentos sandbox apenas em desenvolvimento; ingressos com tokens QR assinados e scanner.
- Bilheteira presencial com caixa, numerário/POS e fecho de turno.
- Dashboard de vendas, ocupação e exportação CSV.
- PostgreSQL, Prisma, Docker Compose e pipeline CI.

## Requisitos

- Node.js 22 (mínimo 20.11), npm e Docker Compose.
- `.env` criado a partir de `.env.example`, com segredos gerados para o ambiente.

## Arranque local

```bash
cp .env.example .env
npm install
npm run db:up
npm run db:generate
npm run db:migrate -- --name init
npm run db:migrate -- --create-only --name constraints
# Copiar backend/prisma/sql/constraints.sql para a migração vazia e guardar
npm run db:migrate
npm run db:seed
npm run dev:backend
npm run dev:frontend
```

O frontend fica em `http://localhost:5173`, a API em `http://localhost:3333/api/v1` e o Mailpit em `http://localhost:8025`.
Para entrar na gestão local, define `SEED_ADMIN_PASSWORD` no `.env` com pelo menos 12 caracteres antes do seed. Não existe palavra-passe administrativa por omissão.

## Demonstração de compra

1. Cria uma companhia, sala, lugares, evento, sessão e escalões de preço na gestão.
2. Publica o evento e regista um cliente.
3. Escolhe lugares no catálogo e conclui o checkout.
4. Em `PAYMENT_PROVIDER=sandbox`, a transação é simulada; os ingressos surgem em **A minha conta → Os meus ingressos**. A confirmação sandbox é recusada em produção.
5. Usa uma conta de validador para ler o QR. HTTPS é necessário para usar a câmara fora de localhost.

## Testes e qualidade

```bash
npm test
npm run test:all
npm run test:db
npm run lint
npm run format:check
npm run build:frontend
```

`test:db` requer o PostgreSQL de teste em `localhost:5433`. O pipeline CI fica em `.github/workflows/ci.yml`.

## Produção em Docker

1. Configura `.env` com URLs públicas, segredos aleatórios, PostgreSQL e SMTP. A produção exige `PAYMENT_PROVIDER=appypay` e credenciais AppyPay válidas; sem elas a API não inicia. O modo sandbox não pode aceitar pagamentos em produção.
2. Cria e revê as migrações Prisma e aplica-as antes de iniciar a API.
3. Publica atrás de um proxy HTTPS e limita o acesso externo à porta web.

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

O Compose de produção não expõe PostgreSQL à internet. Define as cópias de segurança e a retenção no alojamento.

## Documentação

- `docs/arquitetura.md`
- `docs/modelo-de-dados.md`
- `docs/api.md`
- `docs/frontend.md`
- `docs/decisoes-tecnicas.md`
- `docs/roadmap.md`

