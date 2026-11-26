/**
 * Configuração da CLI do Prisma (generate, migrate, studio). O Prisma 7 não lê mais o .env
 * sozinho nem guarda o endereço do banco no schema.prisma: os dois ficam aqui. As migrações ficam
 * em prisma/migrations, ao lado do schema (também quando um teste aponta --schema para uma cópia).
 */

import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  // `generate` não precisa do banco; sem DATABASE_URL (ex.: na construção da imagem Docker) ele
  // continua funcionando.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
