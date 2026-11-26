# Guia do código

Todo arquivo de código começa com um comentário que diz o que ele faz, e as funções com alguma
regra têm um comentário logo acima. O backend segue sempre as mesmas camadas, então o nome do
arquivo já diz onde procurar.

## Caminho de uma requisição

```txt
Tela (frontend/src/pages)
  -> api/conexao.js (axios + token)
  -> http/routes/*Routes.js            (caminhos da API; index.js registra todos)
  -> middlewares/autenticar.js         (rotas protegidas) e permitirPerfis.js (perfil de acesso)
  -> http/controllers/*Controller.js   (lê a requisição e monta a resposta)
  -> schemas/*Schemas.js (Zod)         (valida a entrada)
  -> services/*Service.js              (regras de negócio)
  -> repositories/*Repository.js       (Prisma: consultas, gravações e transações)
  -> Prisma -> PostgreSQL              (gatilhos das migrations)
Erro em qualquer etapa -> middlewares/tratamentoErros.js -> JSON com status e mensagem
```

Exemplo: o campo CNPJ do formulário de cliente sai de `pages/CadastroPage.jsx` (`handleSubmit`), chega
em `POST /api/clientes` (`clientesRoutes.js`), passa por `clientesController.store`, é validado em
`schemas/clientesSchemas.js` (dígitos verificadores em `utils/cnpj.js`), tem a duplicidade
conferida em `services/clientesService.js` e é gravado por `repositories/clientesRepository.js`.

## Migrations

As migrations (`backend/prisma/migrations/*/migration.sql`) não recebem comentários novos: o
Prisma guarda uma soma de verificação de cada migration já aplicada, e alterar o arquivo faria
os bancos existentes acusarem diferença. O que cada uma faz:

| Migration                                        | O que faz                                                                                             |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `20260904010000_init`                            | Tabelas iniciais: usuários, clientes, colaboradores, remuneração, projetos                            |
| `20260919…` a `20260920…`                        | Apontamentos de horas e o enum de status (Pendente, Aprovado, Faturado)                               |
| `20261001…_cliente_empresa` / `_pessoa_fisica`   | Campos de empresa (ReceitaWS) e clientes pessoa física                                                |
| `20261017160000_bonificacao_por_papel`           | Bonificação por papel no projeto, com vigência                                                        |
| `20261017180000_cliente_pf_contatos_unicos`      | E-mail e telefone únicos entre clientes PF                                                            |
| `20261017200000_historico_financeiro_preservado` | Vigências de valor/hora; gatilho `financeiro_historico_imutavel` impede editar ou apagar o histórico  |
| `20261018100000_tarefas_sprints`                 | Tarefas, sprints e responsáveis                                                                       |
| `20261018200000_avaliacao_premiacao`             | Regras e avaliações de premiação; gatilhos tornam regras publicadas e avaliações concluídas imutáveis |
| `20261103010000_equipe_periodos_unicos`          | Impede participações com períodos sobrepostos na equipe do projeto                                    |
| `20261103020000_custos_faturados_preservados`    | Gatilhos que gravam a composição do custo ao faturar e barram mudanças que alterariam custo faturado  |
| `20261104010000_sessoes_revogaveis`              | Tabela de sessões (logout derruba o token)                                                            |
| `20261104020000_limites_autenticacao`            | Contadores de tentativas de login e de recuperação de senha                                           |
| `20261106010000_estados_contratos_projetos`      | Status do projeto (Ativo, Pausado, Encerrado, Cancelado) e tipos de contrato                          |
| `20261107010000_referencias_projetos_avaliacoes` | Liga avaliações aos projetos usados (impede excluir esses projetos)                                   |
| `20261108010000_relatorios_gerados`              | Relatórios gerados (cópia imutável dos dados)                                                         |
| `20261108020000_relatorios_exportacoes`          | Registro de cada download de PDF ou Excel                                                             |
| `20261110010000_historico_importacoes`           | Histórico de importações de horas (imutável)                                                          |
| `20261111010000_tipos_contrato_genericos`        | Tipos de contrato Escopo fechado, Por hora, Fee mensal e Squad                                        |

## Onde fica cada coisa

| Pergunta provável                                 | Abrir                                                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| Onde as rotas da API são registradas?             | `backend/src/http/routes/index.js`                                               |
| Onde o campo de um formulário chega no backend?   | `pages/CadastroPage.jsx` (`handleSubmit`) e o `*Controller.js`                   |
| Para que servem controller, service e repository? | cabeçalho de cada arquivo                                                        |
| Onde está a validação do CNPJ?                    | `schemas/clientesSchemas.js` e `utils/cnpj.js`                                   |
| Validam no front ou no back?                      | `config/cadastros.jsx` e `backend/src/schemas`                                   |
| Onde está a regra das 24 h por dia?               | `services/apontamentosService.js`                                                |
| Id inválido na URL?                               | `utils/lerId.js`                                                                 |
| Regra da senha forte?                             | `schemas/senhaSchemas.js`                                                        |
| Como os erros são tratados?                       | `http/middlewares/tratamentoErros.js`                                            |
| O que é o ErroHttp?                               | `utils/ErroHttp.js`                                                              |
| E se a ReceitaWS cair?                            | `services/cnpjService.js`                                                        |
| Como o front mostra o erro da API?                | `utils/baixarArquivos.js` (`mensagemDeErro`) e `api/conexao.js`                  |
| Onde está a tabela de clientes?                   | `backend/prisma/schema.prisma` (`model Cliente`)                                 |
| O que é uma migration?                            | esta página e `prisma/migrations`                                                |
| Como o custo faturado não muda?                   | migration `custos_faturados_preservados`                                         |
| Como o Prisma se conecta?                         | `config/prisma.js` e `config/env.js`                                             |
| Como funciona o login?                            | `services/autenticacaoService.js` e `http/controllers/autenticacaoController.js` |
| Como protegem as rotas?                           | `http/middlewares/autenticar.js` e `permitirPerfis.js`                           |
| E se tentarem adivinhar a senha?                  | `http/middlewares/limiteAutenticacao.js`                                         |
| Como funciona o esqueci minha senha?              | `services/senhaService.js`                                                       |
| Como a planilha é lida?                           | `services/importacaoApontamentosService.js`                                      |
| Onde é calculado o custo do dashboard?            | `services/custosDashboard.js`                                                    |
| Como o PDF é gerado?                              | `services/relatoriosArquivosService.js`                                          |
| Transação e concorrência?                         | `repositories/apontamentosRepository.js`                                         |
| Como o front sabe se está logado?                 | `frontend/src/autenticacao/AutenticacaoContext.jsx`                              |
| Onde ficam o fuso, a moeda e o nome do sistema?   | `utils/empresa.js` (backend) e `config/empresa.js` (front)                       |
