/**
 * Fábrica do cliente Prisma. No Prisma 7 o cliente fala com o banco pelo adaptador do driver pg.
 * O parâmetro `schema` da URL (usado pelos testes de integração em schemas temporários) vira o
 * schema do adaptador e o search_path da conexão, para as consultas do Prisma e o SQL escrito à
 * mão irem ao mesmo lugar. Este arquivo não abre conexão nenhuma: quem chama decide quando criar.
 */

// O Prisma 7 não lê o .env sozinho; a fábrica pode rodar antes de config/env.js.
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export function criarPrismaClient(url = process.env.DATABASE_URL) {
  // Sem endereço, o cliente é criado mesmo assim e só falha ao consultar (testes sem banco).
  if (!url) return new PrismaClient({ adapter: new PrismaPg({}) });
  const endereco = new URL(url);
  const schema = endereco.searchParams.get("schema") || "public";
  endereco.searchParams.delete("schema");
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) throw new Error("Schema inválido em DATABASE_URL.");
  const adapter = new PrismaPg(
    { connectionString: endereco.toString(), options: `-c search_path="${schema}"` },
    { schema },
  );
  return new PrismaClient({ adapter });
}
