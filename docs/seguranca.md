# Segurança e acesso

## Contas e login

- O login aceita nome de usuário ou e-mail e a senha. A conta precisa estar ativa.
- As senhas são guardadas só como hash bcrypt. Usuário inexistente, senha errada e conta inativa recebem a mesma mensagem ("Usuário ou senha inválidos."), e a comparação de senha é feita mesmo quando o usuário não existe, para não revelar quais contas existem.
- O seed principal cria `admin` e `admin2` (Administrador), `financeiro` (Financeiro), `gestor` (Gestor) e `colaborador` (Colaborador), todas com senha fictícia `Admin123@`; no seed mínimo `seed:demo`, a senha inicial continua `admin123`. A segunda conta de administrador serve para continuar a demonstração enquanto a primeira está bloqueada por tentativas.
- Novas contas são criadas pelo Administrador na tela **Usuários**. A conta nasce com uma senha aleatória que ninguém conhece, e a pessoa recebe por e-mail um convite para criar a própria senha (link de uso único, válido por 72 horas). O link também aparece para o administrador repassar caso o e-mail não chegue; gerar outro invalida o anterior.
- A opção "Lembrar meu usuário" guarda só o identificador no navegador ([login.md](login.md)).

## Sessões

Cada login cria uma sessão no banco (`sessoes`) e devolve um JWT assinado com `JWT_SECRET` (HS256) que carrega o identificador dessa sessão. A validade vem de `JWT_EXPIRATION` (padrão `1d`). Sem `JWT_SECRET`, a API não sobe; com `NODE_ENV=production`, ela também recusa segredos com menos de 32 caracteres ou o `dev-secret` do exemplo.

A cada requisição, a API confere a assinatura e também a sessão: ela precisa existir, não estar revogada nem expirada, e a conta precisa continuar ativa. Por isso:

- **Sair** revoga a sessão no servidor; o token deixa de valer mesmo antes de expirar.
- Redefinir a senha invalida todas as sessões abertas da conta.
- Uma conta marcada como inativa perde o acesso na requisição seguinte.

No navegador, o token fica no `sessionStorage`: sobrevive a recargas da aba, mas não é compartilhado com outras abas e some ao fechar a aba.

## Rotas protegidas

Somente `GET /api/health`, `GET /api/health/pronto`, `POST /api/auth/login`, `POST /api/auth/esqueci-senha`, `POST /api/auth/redefinir-senha/validar` e `POST /api/auth/redefinir-senha` são públicas. Todas as demais exigem `Authorization: Bearer <token>`, inclusive opções de cadastro, consultas de CNPJ/CEP, relatórios e importações. No front, as páginas internas redirecionam para o login e voltam à página pedida depois da autenticação.

## Perfis

Cada conta tem um perfil, conferido pela API em toda requisição (trocar o perfil vale na hora, sem novo login):

| Perfil        | Acesso                                                                                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrador | Tudo, inclusive a gestão de usuários (`/api/usuarios`).                                                                                                                                                                                   |
| Financeiro    | Tudo, inclusive remuneração e valor/hora, menos a gestão de usuários.                                                                                                                                                                     |
| Gestor        | Projetos, horas, aprovação, fechamento, dashboards e relatórios, sem dados salariais: não acessa Remuneração (`/api/remuneracoes`, `/api/bonificacoes-papeis`) nem o financeiro do colaborador, e o valor/hora sai de todas as respostas. |
| Colaborador   | Só **Minhas horas** (`/api/minhas-horas`): lança, edita e exclui as próprias horas pendentes, nos projetos em que está na equipe na data. Qualquer outra rota responde 403.                                                               |

- O perfil Colaborador exige uma conta vinculada a um cadastro de colaborador (regra também no banco). Gestores e administradores podem ter o vínculo para lançar as próprias horas.
- Em Minhas horas, o colaborador e o status vêm da conta (sempre Pendente); horas de outra pessoa respondem 404. Depois de aprovadas, a correção fica com o gestor.
- Para o Gestor, sai de todas as respostas (JSON, planilha de indicadores e relatórios gerados em PDF/Excel) tudo o que leva ao valor/hora de alguém: o próprio valor/hora, o custo e o bônus de cada lançamento e de cada pessoa e, no dashboard de um colaborador, todos os custos, orçamento e assertividade. O nível de remuneração continua aparecendo, e os custos agregados por projeto, cliente e equipe continuam, para acompanhar o orçamento.
- Ninguém tira o próprio acesso de administrador, e o sistema mantém ao menos um administrador ativo. Contas são inativadas, nunca excluídas.
- As contas que já existiam antes dos perfis continuam como Administrador.

## Limite de tentativas

| Rota                 | Por origem (IP) | Por identificador | Janela |
| -------------------- | --------------: | ----------------: | -----: |
| Login                |              60 |                10 | 15 min |
| Esqueci minha senha  |              20 |                 5 | 15 min |
| Conferência do link  |              20 |                10 | 15 min |
| Redefinição de senha |              20 |                10 | 15 min |

O identificador é o login ou o e-mail digitado (sem diferenciar maiúsculas) ou o token de redefinição. Ao passar do limite, a API responde 429 com `Retry-After` e, no corpo, a mensagem "Muitas tentativas. Tente novamente em X" e o campo `tentarNovamenteEm` (segundos); a tela de login mostra a contagem regressiva e desativa o botão Entrar até liberar.

No login, o limite por usuário é progressivo: a 11ª tentativa dentro da janela bloqueia por 10 segundos; depois que o bloqueio acaba, um novo erro bloqueia por 1 minuto e o seguinte por 5 minutos (os próximos continuam em 5 minutos). Insistir durante o bloqueio não aumenta o tempo. Um login certo zera a contagem daquele usuário, e o histórico é esquecido depois de uma janela inteira sem bloqueio. Os tempos ficam em `AUTH_LOGIN_BLOCKS_MS` (padrão `10000,60000,300000`). O limite por origem (IP) continua com janela fixa de 15 minutos. Os contadores ficam no banco (`limites_autenticacao`), então valem para vários processos da API; as chaves são gravadas como HMAC, sem o login em texto. Os limites podem ser ajustados pelas variáveis `AUTH_LOGIN_*`, `AUTH_FORGOT_*` e `AUTH_RESET_*` (`ORIGIN_LIMIT`, `IDENTIFIER_LIMIT`, `WINDOW_MS`).

A API não confia no cabeçalho `X-Forwarded-For`: atrás de um proxy reverso, todas as requisições contam como a mesma origem.

## Senhas e redefinição

- Nova senha: ao menos 8 caracteres, uma letra maiúscula, um número e um símbolo (qualquer caractere que não seja letra, número ou espaço, como `! @ # $ %`), e no máximo 72 bytes UTF-8 (limite do bcrypt; acentos e emojis ocupam mais de um byte). As regras são conferidas na API e repetidas na tela. Senhas já cadastradas continuam entrando; as regras valem ao definir uma senha nova.
- Em **Esqueci minha senha**, o usuário informa o e-mail e recebe o link por e-mail. A resposta é a mesma para e-mails cadastrados ou não, e o envio acontece depois da resposta, para que nem o conteúdo nem o tempo revelem quais e-mails existem. Contas inativas não recebem link. Falhas de envio ficam só no log do servidor.
- Quem administra o servidor também pode gerar o link com `pnpm run senha:link <usuário ou e-mail>`, na pasta `backend`.
- O link vale 30 minutos e só pode ser usado uma vez. A tela de redefinição confere o link assim que abre (`POST /api/auth/redefinir-senha/validar`, com o token no corpo): se ele já foi usado, expirou ou é desconhecido, avisa na hora e não mostra o formulário. Conferir não consome o link. Apenas o hash SHA-256 do token fica no banco, e gerar outro link invalida o anterior.

## Integridade dos dados

- Gravações que dependem de leituras anteriores (apontamentos, vigências, bonificações, equipe, tarefas, premiação e exclusão de projetos) usam transações serializáveis com nova tentativa; se o conflito persistir, a API responde 409 pedindo para atualizar a tela.
- Gatilhos do PostgreSQL protegem o histórico financeiro e os custos faturados também contra escritas diretas no banco ([composicao-financeira.md](composicao-financeira.md), [apontamentos.md](apontamentos.md)).
- Chaves estrangeiras restritivas impedem apagar registros com histórico ([exclusao-projetos.md](exclusao-projetos.md)).

## Respostas de erro

- Dados inválidos: 400 com a lista de campos e mensagens.
- Registro duplicado: 409. Registro inexistente: 404. Banco indisponível: 503.
- Conflitos de custo faturado são traduzidos para mensagens de orientação, sem expor o texto interno do banco.
- Erros de regra de negócio respondem com o próprio status e mensagem. Qualquer erro inesperado responde 500 com "Erro interno do servidor.", sem mensagem interna nem stack; o detalhe fica só no log do servidor.

## Dados e serviços externos

- O log de requisições registra método, caminho sem a query string (que pode ter termos de busca), status, duração e o id do usuário logado; nunca corpo, token ou senha.
- Todas as respostas trazem cabeçalhos de proteção (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy` restritiva e, em produção, `Strict-Transport-Security`) e não anunciam o Express (`X-Powered-By`).
- O CORS só libera os endereços do front: `CORS_ORIGINS` (lista separada por vírgula) ou, sem ela, `FRONTEND_URL`. Outros sites não conseguem chamar a API pelo navegador.
- As consultas de CNPJ (ReceitaWS) e de CEP (ViaCEP) saem do backend e enviam apenas o documento ou o CEP consultado.
- A planilha exportada contém custos internos e valor/hora e é marcada como de uso interno.
- O seed principal usa clientes, pessoas, valores e horas fictícios. O seed mínimo `seed:demo` mantém dois CNPJs públicos de empresas, usados sem relação com os projetos de exemplo.
