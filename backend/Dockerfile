# Imagem da API. Ao iniciar, aplica as migrações pendentes e sobe o servidor.
# Uso pelo docker-compose da raiz: docker compose --profile sistema up -d --build
#
# Duas etapas: a primeira instala só as dependências de produção (a CLI do Prisma está entre elas,
# porque as migrações rodam ao iniciar) e gera o Prisma Client; a final copia apenas a node_modules
# pronta, sem o pnpm, o cache de pacotes e as ferramentas de desenvolvimento.
FROM node:22-slim AS base
# O Prisma precisa do OpenSSL para falar com o PostgreSQL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS dependencias
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod
COPY prisma ./prisma
COPY prisma.config.mjs ./
RUN ./node_modules/.bin/prisma generate

FROM base
ENV NODE_ENV=production PORT=3333
COPY --from=dependencias /app/node_modules ./node_modules
COPY package.json prisma.config.mjs ./
COPY prisma ./prisma
COPY src ./src
COPY scripts ./scripts
EXPOSE 3333
USER node
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://localhost:3333/api/health/pronto').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node src/server.js"]
