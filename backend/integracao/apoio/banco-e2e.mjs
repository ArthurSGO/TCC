// Banco dos testes de ponta a ponta no navegador (frontend/e2e). Cria um schema temporário no
// PostgreSQL local, aplica as migrações e grava dados mínimos; ou apaga esse schema.
//   node integracao/apoio/banco-e2e.mjs criar          -> imprime {"schema": ..., "url": ...}
//   node integracao/apoio/banco-e2e.mjs apagar <schema>
// As contas criadas aqui só existem nesse schema e usam a senha de teste SENHA_E2E abaixo.
import "dotenv/config";

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import bcrypt from "bcrypt";
import { criarPrismaClient } from "../../src/config/clientePrisma.js";

export const SENHA_E2E = "E2e-Senha123@";

const root = fileURLToPath(new URL("../../", import.meta.url));
if (!process.env.DATABASE_URL)
  throw new Error("Configure DATABASE_URL para o PostgreSQL local de desenvolvimento.");
const originalUrl = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(originalUrl.hostname))
  throw new Error("Os testes no navegador aceitam somente PostgreSQL local.");
const nomeValido = (schema) => /^e2e_test_[a-z0-9]+$/.test(schema ?? "");

async function criar() {
  const schema = `e2e_test_${Date.now().toString(36)}`;
  const admin = criarPrismaClient();
  const temporario = mkdtempSync(path.join(tmpdir(), "code-bi-e2e-"));
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    const url = new URL(originalUrl);
    url.searchParams.set("schema", schema);
    // Cópia das migrações com as referências a "public" trocadas pelo schema temporário.
    writeFileSync(
      path.join(temporario, "schema.prisma"),
      readFileSync(path.join(root, "prisma/schema.prisma")),
    );
    mkdirSync(path.join(temporario, "migrations"));
    for (const pasta of readdirSync(path.join(root, "prisma/migrations"), {
      withFileTypes: true,
    }).filter((item) => item.isDirectory())) {
      mkdirSync(path.join(temporario, "migrations", pasta.name));
      const sql = readFileSync(
        path.join(root, "prisma/migrations", pasta.name, "migration.sql"),
        "utf8",
      );
      writeFileSync(
        path.join(temporario, "migrations", pasta.name, "migration.sql"),
        sql.replaceAll('"public".', `"${schema}".`),
      );
    }
    writeFileSync(
      path.join(temporario, "migrations/migration_lock.toml"),
      'provider = "postgresql"\n',
    );
    const migracao = spawnSync(
      process.execPath,
      [
        "node_modules/prisma/build/index.js",
        "migrate",
        "deploy",
        "--schema",
        path.join(temporario, "schema.prisma"),
      ],
      {
        cwd: root,
        env: { ...process.env, DATABASE_URL: url.toString() },
        encoding: "utf8",
        windowsHide: true,
      },
    );
    if (migracao.status !== 0)
      throw new Error(
        `Falha nas migrações do schema temporário:\n${migracao.stdout}\n${migracao.stderr}`,
      );

    const banco = criarPrismaClient(url.toString());
    try {
      const cliente = await banco.cliente.create({ data: { nome: "Cliente E2E" } });
      const ana = await banco.colaborador.create({
        data: {
          nomeCompleto: "Ana Lima",
          email: "ana.lima@e2e.local",
          cargo: "QA",
          departamento: "Qualidade",
        },
      });
      const projeto = await banco.projeto.create({
        data: {
          clienteId: cliente.id,
          nome: "Portal E2E",
          tipoContrato: "ESCOPO_FECHADO",
          horasContratadas: 100,
          valorProjeto: 10000,
          dataInicio: new Date("2026-01-01"),
        },
      });
      await banco.projetoColaborador.create({
        data: {
          projetoId: projeto.id,
          colaboradorId: ana.id,
          papel: "QA",
          dataEntrada: new Date("2026-01-01"),
        },
      });
      const senhaHash = await bcrypt.hash(SENHA_E2E, 4);
      await banco.usuario.createMany({
        data: [
          {
            nomeUsuario: "admin-e2e",
            email: "admin@e2e.local",
            senhaHash,
            perfil: "ADMINISTRADOR",
          },
          {
            nomeUsuario: "ana-e2e",
            email: "ana@e2e.local",
            senhaHash,
            perfil: "COLABORADOR",
            colaboradorId: ana.id,
          },
        ],
      });
    } finally {
      await banco.$disconnect();
    }
    console.log(JSON.stringify({ schema, url: url.toString() }));
  } catch (error) {
    await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
    throw error;
  } finally {
    await admin.$disconnect();
    rmSync(temporario, { recursive: true, force: true });
  }
}

async function apagar(schema) {
  if (!nomeValido(schema)) throw new Error("Schema de teste inválido.");
  const admin = criarPrismaClient();
  try {
    await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } finally {
    await admin.$disconnect();
  }
}

const [acao, schema] = process.argv.slice(2);
if (acao === "criar") await criar();
else if (acao === "apagar") await apagar(schema);
else throw new Error("Use: banco-e2e.mjs criar | apagar <schema>");
