# Melhorias planejadas

Lista de melhorias do sistema depois da entrega do TCC, em ordem de prioridade dentro de cada grupo.
Marque `[x]` quando o item estiver concluído e integrado na `develop`.

## 1. Segurança

- [x] **CORS restrito ao front.** `cors()` em `backend/src/app.js` aceita qualquer origem; limitar a `FRONTEND_URL`.
- [x] **Erros 500 sem detalhes internos.** `tratamentoErros.js` devolve `error.message` e `stack` de erros inesperados, e o `NODE_ENV` padrão é `development`. Em produção, responder só uma mensagem genérica e registrar o erro no log.
- [x] **`JWT_SECRET` obrigatório.** A API sobe sem o segredo e o `.env.example` sugere `"dev-secret"`. Recusar subir sem segredo (e com segredo fraco em produção).
- [x] **Cabeçalhos de segurança HTTP** (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` etc.).
- [x] **Perfil Financeiro:** só Administrador e Financeiro veem remuneração, vigências e valor/hora; o Gestor perdeu esse acesso.
- [x] **Custo por pessoa oculto do Gestor:** o Gestor vê só custos agregados por projeto, cliente e equipe; o custo de cada lançamento e de cada pessoa sai das telas, da API e dos arquivos.

## 2. Produto

- [x] **Perfis e tela de usuários.** Administrador, Gestor e Colaborador; contas criadas na tela Usuários com convite por e-mail; vínculo do usuário com o colaborador.
- [x] **Colaborador lançando as próprias horas** (Minhas horas, só nos projetos da equipe e só pendentes).
- [x] **Aprovação em lote** das horas pendentes (marcadas ou pelo filtro), com histórico de quem aprovou.
- [x] **Lembretes por e-mail:** lembrete semanal (automático às segundas e manual) para quem não lançou horas e aviso ao colaborador quando as horas são aprovadas.
- [x] **Fechamento do mês:** mês terminado e sem pendentes é fechado; o banco trava lançar, alterar e excluir horas nele; só o administrador reabre.
- [ ] **Configurações da empresa:** fuso (`America/Sao_Paulo` e `-03:00` fixos no código), moeda e remetente dos e-mails (`MAIL_FROM` padrão ainda diz "CODE BI").
- [ ] **Listas editáveis:** cargos, níveis e departamentos estão fixos em `backend/src/schemas/opcoesCadastro.js`.
- [ ] **Avisos por e-mail:** horas aprovadas/rejeitadas e lembrete semanal de lançamento.
- [ ] **Integração com ClickUp ou Jira** (tarefas e sprints já têm os campos `origem` e `externalId`).

## 3. Desempenho

- [x] **Índices por data nos apontamentos:** `(projetoId, data)` e `(colaboradorId, data)`, já que dashboard e relatórios filtram por período.
- [ ] **Paginação no dashboard individual e no histórico de alterações:** a lista de apontamentos, o histórico de importações e o de relatórios já são paginados no servidor; o dashboard por projeto/colaborador e o histórico de apontamentos alterados ainda trazem tudo e paginam só na tela.
- [x] **Telas carregadas sob demanda:** o bundle principal tem ~580 kB e o dos gráficos ~385 kB; usar `React.lazy` nas rotas.

## 4. Código

- [ ] **Dividir telas e serviços grandes:** `CadastroPage.jsx` (~1600 linhas), `PremiacaoPage.jsx` (~1450), `RelatoriosPage.jsx` (~1200), `importacaoApontamentosService.js` (~1250).
- [ ] **Autenticação no mesmo padrão do resto** (controller → service → repository), em vez de lógica e Prisma direto em `autenticacaoRoutes.js`.
- [x] **Atualizar dependências:** nodemailer 9 → 10, pdfkit 0.17 → 0.21 e as versões compatíveis de todas as outras.
- [ ] **Prisma 6 → 7** (muda a conexão com o banco para adaptadores e a configuração do client).
- [ ] **Imagem da API menor:** hoje tem ~1,3 GB porque leva as dependências de desenvolvimento (a CLI do Prisma é usada nas migrações ao iniciar).
- [ ] **Testes de ponta a ponta no navegador** (Playwright): login, lançamento, aprovação e relatório.
- [x] **Índice do histórico de apontamentos:** a migração cria `(situacao, createdAt DESC)`, mas o `schema.prisma` declara sem ordem; alinhar o schema para o Prisma não acusar diferença.
- [ ] **Enxugar os comentários acadêmicos** (`[SEGURANCA]`, `[ROTA]` etc.).

## 5. Infraestrutura

- [x] **Dockerfiles do backend e do frontend**, para `docker compose up` subir o sistema inteiro.
- [x] **`/health/pronto` conferindo o banco.**
- [x] **Log das requisições e desligamento organizado do servidor.**
- [ ] **Publicação:** HTTPS, backup automático do banco e um destino de deploy (VPS, Render ou Fly).
