# Imagem da API. Ao iniciar, aplica as migrações pendentes e sobe o servidor.
# Uso pelo docker-compose da raiz: docker compose --profile sistema up -d --build
FROM node:22-slim

# O Prisma precisa do OpenSSL para falar com o PostgreSQL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY prisma ./prisma
RUN pnpm exec prisma generate
COPY src ./src
COPY scripts ./scripts

ENV NODE_ENV=production PORT=3333
EXPOSE 3333
USER node
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://localhost:3333/api/health/pronto').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && exec node src/server.js"]
