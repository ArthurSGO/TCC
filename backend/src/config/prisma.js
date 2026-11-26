/**
 * Cria a conexão única com o PostgreSQL pelo Prisma (DATABASE_URL do .env). Os repositories
 * importam este cliente; controllers e services não acessam o banco direto.
 */

import { criarPrismaClient } from "./clientePrisma.js";

const prisma = criarPrismaClient();

export default prisma;
