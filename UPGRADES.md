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
- [x] **Configurações da empresa:** `NOME_SISTEMA`, `EMPRESA_FUSO` e `EMPRESA_MOEDA` no `.env` valem para a API, os e-mails, os PDFs, as planilhas e o front (lido em `GET /api/configuracoes`); nada de fuso ou moeda fixo no código.
- [x] **Listas editáveis:** cargos, departamentos, níveis e papéis ficam no banco e são editados na tela Listas de cadastro (Administração); opção em uso só pode ser desativada.
- [ ] **Integração com ClickUp ou Jira** (tarefas e sprints já têm os campos `origem` e `externalId`). **Adiada em 26/11/2026:** sem acesso a um workspace real de empresa para servir de modelo, o mapeamento de campos, status e sprints seria feito às cegas. Retomar quando houver uma conta de teste com dados reais da ferramenta escolhida.

## 3. Desempenho

- [x] **Índices por data nos apontamentos:** `(projetoId, data)` e `(colaboradorId, data)`, já que dashboard e relatórios filtram por período.
- [x] **Paginação no dashboard individual e no histórico de alterações:** os apontamentos dos dashboards de projeto e de colaborador e o histórico de apontamentos alterados chegam do servidor uma página por vez.
- [x] **Telas carregadas sob demanda:** o bundle principal tem ~580 kB e o dos gráficos ~385 kB; usar `React.lazy` nas rotas.

## 4. Código

- [x] **Dividir telas e serviços grandes:** `CadastroPage.jsx` (1636 → ~1130 linhas, com `CampoCadastro`, `TabelaCadastro` e `AjudaCadastro`), `PremiacaoPage.jsx` (1446 → ~1025), `RelatoriosPage.jsx` (1212 → ~760, com `RelatorioPrevia`) e `importacaoApontamentosService.js` (1271 → ~690, com `importacaoModelo.js` e `importacaoDefinicoes.js`).
- [x] **Autenticação no mesmo padrão do resto:** `autenticacaoController`, `autenticacaoService` e `autenticacaoSchemas`; a rota só liga os limites de tentativas ao controller.
- [x] **Atualizar dependências:** nodemailer 9 → 10, pdfkit 0.17 → 0.21 e as versões compatíveis de todas as outras.
- [x] **Prisma 6 → 7:** o cliente conecta pelo adaptador `@prisma/adapter-pg` (`src/config/clientePrisma.js`), o endereço do banco fica em `prisma.config.mjs` e os conflitos de transação são reconhecidos nos dois formatos de erro (`utils/conflitoTransacao.js`).
- [x] **Imagem da API menor:** de ~1,35 GB para ~760 MB (~850 MB com o Prisma 7), com duas etapas no Dockerfile e só as dependências de produção (a CLI do Prisma passou para elas, porque as migrações rodam ao iniciar).
- [x] **Testes de ponta a ponta no navegador** (Playwright, `pnpm run test:e2e` no frontend): login, lançamento em Minhas horas, aprovação e relatório, num schema temporário e com API e front próprios.
- [x] **Índice do histórico de apontamentos:** a migração cria `(situacao, createdAt DESC)`, mas o `schema.prisma` declara sem ordem; alinhar o schema para o Prisma não acusar diferença.
- [x] **Enxugar os comentários acadêmicos:** as etiquetas (`[SEGURANCA]`, `[ROTA]` etc.) saíram dos comentários; o guia do código explica as camadas pelo nome dos arquivos.

## 5. Infraestrutura

- [x] **Dockerfiles do backend e do frontend**, para `docker compose up` subir o sistema inteiro.
- [x] **`/health/pronto` conferindo o banco.**
- [x] **Log das requisições e desligamento organizado do servidor.**
- [x] **Publicação:** `docker-compose.producao.yml` para um servidor próprio (VPS) com HTTPS automático (Caddy), backup diário do banco, `TRUST_PROXY` e o script `admin:criar` para o primeiro administrador ([docs/publicacao.md](docs/publicacao.md)). Falta escolher o servidor e o domínio.
