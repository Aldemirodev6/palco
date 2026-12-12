# Roadmap PALCO

| Fase | Descrição | Estado |
|---|---|---|
| 1 | Planeamento e arquitetura | Concluída |
| 2 | Design UI/UX | Concluída |
| 3 | Base de dados, Prisma, seeds e restrições | Implementada; migração inicial gerada e a validar no arranque |
| 4 | Backend e API | Implementada: autenticação, utilizadores, companhias, locais, salas, eventos, sessões, preços, promoções e catálogo |
| 5 | Frontend | Implementado: catálogo, conta, gestão, checkout, ingressos, scanner, bilheteira e relatórios |
| 6 | Sistema de vendas | Implementado: pedidos, reserva temporária, ocupação, preços recalculados no servidor e cancelamento |
| 7 | Pagamentos | Sandbox implementado; integração AppyPay requer credenciais e contrato de API da conta |
| 8 | QR Code | Implementado: token assinado, apresentação no ingresso e envio ao validador |
| 9 | Scanner | Implementado: leitura pela câmara em navegadores compatíveis e entrada manual, com validação atómica |
| 10 | Dashboard e relatórios | Implementado: receita, pedidos, ingressos, ocupação e exportação CSV |
| 11 | Testes automatizados | Testes existentes mantidos; executar a suíte e acrescentar cobertura dos novos fluxos antes de produção |
| 12 | Segurança e desempenho | Controlos de acesso, rate limit, assinatura, idempotência e limites de venda; auditoria externa ainda necessária |
| 13 | Docker e publicação | Compose e imagens de produção preparados. Domínio, TLS, SMTP, migrações e alojamento são configuração do operador |

## Antes de produção

1. Criar e aplicar as migrações Prisma e as restrições SQL descritas em `modelo-de-dados.md`.
2. Trocar todos os segredos por valores aleatórios fortes; não reutilizar valores de exemplo.
3. Configurar `APP_URL`, PostgreSQL, SMTP, cópias de segurança, HTTPS e regras de rede do alojamento.
4. Definir e validar o fornecedor de pagamentos. O modo incluído por omissão é sandbox e não movimenta dinheiro real.
5. Executar testes unitários, integração com PostgreSQL, lint, formatação, build e verificações de concorrência antes de abrir vendas reais.

## Decisões assumidas

- Vendas online e teste local usam `PAYMENT_PROVIDER=sandbox`.
- A bilheteira aceita numerário e terminal POS registados no caixa.
- Salas podem ter lugares numerados ou lotação livre, por sessão.
- O deploy incluído é uma base Docker para servidor atrás de HTTPS. Não inclui conta cloud, domínio nem credenciais externas.
