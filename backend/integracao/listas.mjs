// Teste de integração isolado: cria um schema temporário no PostgreSQL local,
// aplica as migrações e remove somente esse schema ao terminar.
import "dotenv/config";

process.env.LOG_REQUISICOES ??= "false";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { criarPrismaClient } from "../src/config/clientePrisma.js";

const root = fileURLToPath(new URL("../", import.meta.url));
if (!process.env.DATABASE_URL)
  throw new Error("Configure DATABASE_URL para o PostgreSQL local de desenvolvimento.");
const originalUrl = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(originalUrl.hostname))
  throw new Error("Este teste aceita somente PostgreSQL local.");
const schema = `listas_test_${Date.now().toString(36)}`;
if (!/^listas_test_[a-z0-9]+$/.test(schema)) throw new Error("Schema temporário inválido.");
const admin = criarPrismaClient();
let client;
let created = false;
const temporaryProject = mkdtempSync(path.join(tmpdir(), "code-bi-listas-"));
try {
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  created = true;
  const testUrl = new URL(originalUrl);
  testUrl.searchParams.set("schema", schema);
  process.env.DATABASE_URL = testUrl.toString();
  // Migrações antigas contêm referências explícitas a public. Substituí-las só
  // nesta cópia de teste impede que o ensaio toque o schema real.
  writeFileSync(
    path.join(temporaryProject, "schema.prisma"),
    readFileSync(path.join(root, "prisma/schema.prisma")),
  );
  mkdirSync(path.join(temporaryProject, "migrations"));
  for (const directory of readdirSync(path.join(root, "prisma/migrations"), {
    withFileTypes: true,
  }).filter((item) => item.isDirectory())) {
    const target = path.join(temporaryProject, "migrations", directory.name);
    mkdirSync(target);
    const sql = readFileSync(
      path.join(root, "prisma/migrations", directory.name, "migration.sql"),
      "utf8",
    );
    writeFileSync(path.join(target, "migration.sql"), sql.replaceAll('"public".', `"${schema}".`));
  }
  writeFileSync(
    path.join(temporaryProject, "migrations/migration_lock.toml"),
    'provider = "postgresql"\n',
  );
  const migration = spawnSync(
    process.execPath,
    [
      "node_modules/prisma/build/index.js",
      "migrate",
      "deploy",
      "--schema",
      path.join(temporaryProject, "schema.prisma"),
    ],
    {
      cwd: root,
      env: process.env,
      encoding: "utf8",
      windowsHide: true,
    },
  );
  if (migration.status !== 0)
    throw new Error(
      `Falha ao preparar o schema temporário:\n${migration.stdout}\n${migration.stderr}`,
    );
  ({ default: client } = await import("../src/config/prisma.js"));
  const { app } = await import("../src/app.js");
  const { env } = await import("../src/config/env.js");
  const { createTestSession } = await import("./apoio/sessao-teste.mjs");

  const { opcoesCadastroService } = await import("../src/services/opcoesCadastroService.js");

  // A migração grava as listas iniciais.
  const porTipo = async (tipo) =>
    (await client.opcaoCadastro.findMany({ where: { tipo }, orderBy: { ordem: "asc" } })).map(
      (opcao) => opcao.nome,
    );
  assert.equal((await porTipo("NIVEL")).length, 20);
  assert.equal((await porTipo("CARGO"))[0], "Product Owner");

  // Valor gravado direto no banco, fora da lista: entra no fim dela quando a API sobe.
  await client.colaborador.create({
    data: {
      nomeCompleto: "Ana Lima",
      email: "ana@example.local",
      cargo: "Cargo Legado",
      departamento: "Tecnologia",
    },
  });
  await opcoesCadastroService.preparar();
  assert.equal((await porTipo("CARGO")).at(-1), "Cargo Legado");

  const conta = (nomeUsuario, dados = {}) =>
    client.usuario.create({
      data: { nomeUsuario, email: `${nomeUsuario}@example.local`, senhaHash: "x", ...dados },
    });
  const tokens = {
    admin: await createTestSession(client, await conta("admin-teste"), env.jwtSecret),
    gestor: await createTestSession(
      client,
      await conta("gestor-teste", { perfil: "GESTOR" }),
      env.jwtSecret,
    ),
  };

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const chamar = async (quem, rota, method = "GET", corpo) => {
    const resposta = await fetch(base + rota, {
      method,
      headers: { Authorization: `Bearer ${tokens[quem]}`, "Content-Type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    const texto = await resposta.text();
    return { status: resposta.status, corpo: texto ? JSON.parse(texto) : null };
  };
  try {
    // Só o Administrador gerencia; qualquer perfil de gestão lê as listas ativas.
    assert.equal((await chamar("gestor", "/opcoes-cadastro/gestao")).status, 403);
    assert.equal(
      (await chamar("gestor", "/opcoes-cadastro", "POST", { tipo: "CARGO", nome: "X" })).status,
      403,
    );
    assert.equal((await chamar("gestor", "/opcoes-cadastro")).status, 200);

    const gestao = await chamar("admin", "/opcoes-cadastro/gestao");
    assert.equal(gestao.status, 200);
    const cargos = gestao.corpo.find((lista) => lista.tipo === "CARGO");
    assert.equal(cargos.opcoes.find((opcao) => opcao.nome === "Cargo Legado").emUso, 1);

    // Inclusão: entra no fim e já vale nos formulários e na validação.
    const nova = await chamar("admin", "/opcoes-cadastro", "POST", {
      tipo: "CARGO",
      nome: "  Analista de Testes ",
    });
    assert.equal(nova.status, 201);
    assert.equal(nova.corpo.nome, "Analista de Testes");
    assert.equal(
      (
        await chamar("admin", "/opcoes-cadastro", "POST", {
          tipo: "CARGO",
          nome: "analista de TESTES",
        })
      ).status,
      409,
    );
    assert.ok(
      (await chamar("gestor", "/opcoes-cadastro")).corpo.cargos.includes("Analista de Testes"),
    );
    const contratado = await chamar("gestor", "/colaboradores", "POST", {
      nomeCompleto: "Bruno Costa",
      email: "bruno@example.local",
      cargo: "Analista de Testes",
      departamento: "Qualidade",
    });
    assert.equal(contratado.status, 201);
    const invalido = await chamar("gestor", "/colaboradores", "POST", {
      nomeCompleto: "Carla Dias",
      email: "carla@example.local",
      cargo: "Cargo Inexistente",
      departamento: "Qualidade",
    });
    assert.equal(invalido.status, 400);

    // Em uso: não renomeia nem exclui; desativada, some dos formulários e continua válida.
    assert.equal(
      (await chamar("admin", `/opcoes-cadastro/${nova.corpo.id}`, "PUT", { nome: "QA Sênior" }))
        .status,
      409,
    );
    assert.equal(
      (await chamar("admin", `/opcoes-cadastro/${nova.corpo.id}`, "DELETE")).status,
      409,
    );
    const desativada = await chamar("admin", `/opcoes-cadastro/${nova.corpo.id}`, "PUT", {
      ativo: false,
    });
    assert.equal(desativada.status, 200);
    assert.equal(desativada.corpo.emUso, 1);
    assert.equal(
      (await chamar("gestor", "/opcoes-cadastro")).corpo.cargos.includes("Analista de Testes"),
      false,
    );
    const editado = await chamar("gestor", `/colaboradores/${contratado.corpo.id}`, "PUT", {
      nomeCompleto: "Bruno Costa Lima",
      cargo: "Analista de Testes",
    });
    assert.equal(editado.status, 200);

    // Sem uso: renomeia, muda de posição e exclui.
    const livre = await chamar("admin", "/opcoes-cadastro", "POST", {
      tipo: "PAPEL",
      nome: "Coach",
    });
    assert.equal(livre.status, 201);
    const renomeado = await chamar("admin", `/opcoes-cadastro/${livre.corpo.id}`, "PUT", {
      nome: "Agile Coach",
    });
    assert.equal(renomeado.corpo.nome, "Agile Coach");
    assert.equal(
      (
        await chamar("admin", `/opcoes-cadastro/${livre.corpo.id}/mover`, "POST", {
          direcao: "SUBIR",
        })
      ).status,
      204,
    );
    const papeis = await porTipo("PAPEL");
    assert.equal(papeis.at(-2), "Agile Coach");
    assert.deepEqual((await chamar("gestor", "/projetos/papeis")).corpo.slice(-2), [
      "Agile Coach",
      "Suporte Técnico",
    ]);
    assert.equal(
      (await chamar("admin", `/opcoes-cadastro/${livre.corpo.id}`, "DELETE")).status,
      204,
    );
    assert.equal((await porTipo("PAPEL")).includes("Agile Coach"), false);
    assert.equal((await chamar("admin", "/opcoes-cadastro/999999", "DELETE")).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  console.log(
    "OK: listas no banco com as opções iniciais, valores já usados incluídos ao subir, inclusão, ordem, opção desativada fora dos formulários e ainda válida, renomear e excluir só sem uso, nomes repetidos recusados e gestão só do Administrador.",
  );
} finally {
  await client?.$disconnect();
  if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.$disconnect();
  const resolvedProject = path.resolve(temporaryProject);
  if (
    path.dirname(resolvedProject) === path.resolve(tmpdir()) &&
    path.basename(resolvedProject).startsWith("code-bi-listas-")
  )
    rmSync(resolvedProject, { recursive: true, force: true });
}
