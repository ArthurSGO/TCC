# Publicação em um servidor

O sistema é publicado num servidor próprio (VPS de qualquer provedor) com Docker. O arquivo
`docker-compose.producao.yml` sobe cinco serviços:

| Serviço    | O que faz                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------- |
| `caddy`    | Único exposto (portas 80 e 443). Obtém e renova o certificado HTTPS e redireciona HTTP para HTTPS. |
| `web`      | Front (build do Vite servido pelo nginx).                                                          |
| `api`      | API; aplica as migrações pendentes ao iniciar.                                                     |
| `postgres` | Banco, sem porta publicada.                                                                        |
| `backup`   | `pg_dump` ao subir e uma vez por dia, na pasta `backups/` do servidor.                             |

O front e a API ficam no mesmo endereço: o Caddy repassa `/api` para a API, então não há CORS
entre domínios.

## Antes de começar

- Um servidor Linux com Docker e o plugin Compose, com as portas 80 e 443 liberadas no firewall.
- Um domínio (ou subdomínio) com registro DNS do tipo A apontando para o IP do servidor. O
  certificado só é emitido depois que o DNS responde com esse IP.
- Opcional: uma conta SMTP para os e-mails (convites, esqueci minha senha, avisos de horas).

## Primeira instalação

1. Copie o projeto para o servidor (por exemplo, `git clone` do repositório).
2. Na raiz do projeto, crie o arquivo de configuração e preencha:

   ```bash
   cp .env.producao.example .env.producao
   ```

   - `DOMINIO`: o endereço do sistema, sem `https://`.
   - `EMAIL_HTTPS`: e-mail para os avisos do certificado.
   - `POSTGRES_PASSWORD` e `JWT_SECRET`: valores longos e aleatórios, por exemplo
     `openssl rand -base64 48`. O `JWT_SECRET` precisa de pelo menos 32 caracteres.
   - `NOME_SISTEMA`, `EMPRESA_FUSO` e `EMPRESA_MOEDA`: nome, fuso e moeda da empresa.
   - `SMTP_*` e `MAIL_FROM`: o servidor de e-mail.

   O `.env.producao` fica fora do Git (`.gitignore`); não envie esse arquivo para o repositório.

3. Suba tudo:

   ```bash
   docker compose -f docker-compose.producao.yml --env-file .env.producao up -d --build
   ```

4. Crie o primeiro administrador. O comando mostra um link de uso único, válido por 30 minutos,
   para a pessoa criar a própria senha:

   ```bash
   docker compose -f docker-compose.producao.yml --env-file .env.producao exec api \
     node scripts/criar-admin.mjs admin ti@suaempresa.com.br
   ```

5. Abra `https://DOMINIO`, entre como administrador e confira a empresa em Listas de cadastro.
   As demais contas são criadas na tela Usuários, com convite por e-mail.

## Atualizar para uma versão nova

```bash
git pull
docker compose -f docker-compose.producao.yml --env-file .env.producao up -d --build
```

A API aplica as migrações novas ao subir. Antes de atualizar, confira se o backup do dia está na
pasta `backups/`.

## Backups

O serviço `backup` grava `backups/sistema-AAAA-MM-DD_HHMM.dump` ao subir e todo dia na
`BACKUP_HORA` (padrão 03h, no fuso da empresa), e apaga os arquivos com mais de `BACKUP_DIAS` dias
(padrão 14). Os arquivos ficam no próprio servidor: copie a pasta para outro lugar (outro
servidor, armazenamento de objetos) para não perder os dados junto com a máquina.

Para restaurar um backup (substitui os dados atuais do banco):

```bash
docker compose -f docker-compose.producao.yml --env-file .env.producao stop api
docker compose -f docker-compose.producao.yml --env-file .env.producao exec -T postgres \
  pg_restore --clean --if-exists -U sistema -d sistema_indicadores < backups/sistema-2026-11-26_0300.dump
docker compose -f docker-compose.producao.yml --env-file .env.producao start api
```

Troque `sistema` e `sistema_indicadores` se tiver mudado `POSTGRES_USER` e `POSTGRES_DB`.

## Conferir o funcionamento

- `https://DOMINIO/api/health/pronto` responde `{"status":"ok","banco":"ok"}`.
- `docker compose -f docker-compose.producao.yml --env-file .env.producao logs -f api` mostra uma
  linha por requisição e os erros inesperados.
- `docker compose -f docker-compose.producao.yml --env-file .env.producao logs backup` mostra cada
  backup gravado.

## Testar no próprio computador

Com `DOMINIO=localhost` no `.env.producao`, o Caddy usa um certificado próprio (o navegador avisa
que ele não é reconhecido). Serve para conferir a montagem antes de publicar; pare com
`docker compose -f docker-compose.producao.yml --env-file .env.producao down`.
