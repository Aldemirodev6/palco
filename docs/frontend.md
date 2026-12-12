# Frontend (Fase 5)

React 18 + Vite + React Router + Tailwind + Axios + React Hook Form + Zod + Lucide. Português (pt-AO), Kz inteiros.

## Estrutura (`frontend/src`)

```
lib/          api (Axios + renovação de sessão), format, schemas Zod, labels, useFetch
context/      AuthContext (sessão), ThemeContext (claro/escuro)
components/   ui/ (Button, Field, Modal, Toast…), layout/ (AppLayout, AdminLayout, Guards), events/ (EventCard, SeatMap, Poster)
pages/        Catálogo, Evento, Login, Registo, Verificar email, Recuperar/Redefinir palavra-passe, Conta
pages/admin/  Eventos (+detalhe com sessões e preços), Locais (+salas e gerador de lugares), Promoções, Utilizadores, Companhias
```

## Rotas

| Rota | Acesso |
|---|---|
| `/` catálogo, `/espetaculos/:id` | público |
| `/entrar`, `/registar`, `/verificar-email`, `/recuperar-palavra-passe`, `/redefinir-palavra-passe` | público (os links dos emails apontam para aqui) |
| `/conta` | autenticado |
| `/gestao/*` | ADMIN, EVENT_MANAGER (`/gestao/companhias`: só ADMIN) |

## Decisões

- **Sessão:** o access token fica só em memória; ao abrir a app, o cookie httpOnly de refresh retoma a sessão. Um 401 provoca um único refresh partilhado e repete o pedido; se falhar, a app volta a anónimo.
- **Proxy de desenvolvimento:** o Vite encaminha `/api` para `localhost:3333`, o que mantém o cookie de sessão no mesmo domínio (sem CORS em desenvolvimento).
- **Guardas de rota** são apenas conveniência: toda a autorização é imposta pela API.
- **Tema:** tokens de cor em variáveis CSS (`:root` e `.dark`), usados pelo Tailwind. Escuro por omissão; a escolha fica em `localStorage`.
- **Acessibilidade:** campos com `label`, erros com `role="alert"`, alvos ≥ 44 px, navegação por teclado, diálogos com `Esc`, mapa de lugares com `aria-label` por lugar.
- **Mapa de lugares:** só leitura no catálogo (dados reais da API). A seleção (`onToggle`) fica pronta para a Fase 6, onde passa a reservar lugares.
- **Sem funcionalidades falsas:** não há botão de compra enquanto a Fase 6 não existir.

## Correr

```bash
npm install
npm run dev:backend      # API em :3333
npm run dev:frontend     # http://localhost:5173
npm run test:frontend
npm run build:frontend
```
