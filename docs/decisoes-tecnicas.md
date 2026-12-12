# Decisões técnicas (ADRs)

## ADR-001 — Monorepo com npm workspaces
Frontend, backend, e2e e infra no mesmo repositório para facilitar CI e evolução coordenada.

## ADR-002 — Express com JavaScript (ESM)
Imposto pelos requisitos do projeto. Compensamos a ausência de tipos com Zod nas fronteiras,
JSDoc nos serviços e testes extensivos.

## ADR-003 — Fábrica `createApp`
A aplicação é criada por função sem abrir porta, permitindo testes com Supertest sem efeitos
colaterais.

## ADR-004 — Configuração validada no arranque
`loadEnv()` valida variáveis com Zod e falha cedo. Segredos devem ter pelo menos 32 caracteres.

## ADR-005 — Dinheiro em inteiros
Kz sem casas decimais; sem floats em cálculos de preço.

## ADR-006 — Concorrência resolvida na base de dados
Lugares: restrição única + `SeatHold`. Validação de ingresso: `UPDATE ... WHERE status='VALID'`.
Capacidade sem lugares: contador atómico condicional.

## ADR-007 — Pagamentos por adaptadores
Interface `PaymentProvider` isola Multicaixa Express/AppyPay, referência, transferência, TPA e
presencial. Webhooks com assinatura HMAC e chave de idempotência.

## ADR-008 — Sessões com access + refresh token
Access JWT curto; refresh em cookie httpOnly, armazenado com hash e rotação, permitindo revogar
sessões.

## ADR-009 — QR Code opaco
O QR contém só um identificador aleatório assinado. Os dados ficam no servidor.

## ADR-010 — Repositories adiados
Os services recebem o cliente Prisma por injeção e acedem-lhe diretamente. Uma camada de
repository só será criada onde houver reutilização de consultas (previsto nas fases de vendas e
relatórios). Simplifica o código e mantém os testes com Prisma simulado possíveis.

## ADR-011 — Refresh token com deteção de reutilização
Cada refresh rotaciona o token. Se um token já revogado for apresentado, todas as sessões do
utilizador são revogadas (assume-se roubo). O cookie é `httpOnly`, `sameSite=lax`, limitado ao
path `/api/v1/auth`, e `secure` em produção.

## ADR-012 — Convite de staff por email
Utilizadores de staff são criados com palavra-passe aleatória inutilizável e definem a sua
através do link de recuperação (válido 3 dias). O administrador nunca conhece a palavra-passe.
