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
const schema = `fechamento_test_${Date.now().toString(36)}`;
if (!/^fechamento_test_[a-z0-9]+$/.test(schema)) throw new Error("Schema temporário inválido.");
const admin = criarPrismaClient();
let client;
let created = false;
const temporaryProject = mkdtempSync(path.join(tmpdir(), "code-bi-fechamento-"));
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

  const cliente = await client.cliente.create({ data: { nome: "Cliente de teste" } });
  const projeto = await client.projeto.create({
    data: {
      clienteId: cliente.id,
      nome: "Projeto do fechamento",
      tipoContrato: "ESCOPO_FECHADO",
      horasContratadas: 100,
      valorProjeto: 1000,
      dataInicio: new Date("2026-01-01"),
    },
  });
  const pessoa = await client.colaborador.create({
    data: {
      nomeCompleto: "Ana Lima",
      email: "ana@example.local",
      cargo: "Desenvolvedor",
      departamento: "Tecnologia",
    },
  });
  await client.projetoColaborador.create({
    data: {
      projetoId: projeto.id,
      colaboradorId: pessoa.id,
      papel: "Desenvolvedor",
      dataEntrada: new Date("2026-01-01"),
    },
  });
  const conta = (nomeUsuario, dados = {}) =>
    client.usuario.create({
      data: { nomeUsuario, email: `${nomeUsuario}@example.local`, senhaHash: "x", ...dados },
    });
  const administrador = await conta("admin-teste");
  const gestor = await conta("gestor-teste", { perfil: "GESTOR" });
  const colaborador = await conta("ana-teste", { perfil: "COLABORADOR", colaboradorId: pessoa.id });
  const tokens = {
    admin: await createTestSession(client, administrador, env.jwtSecret),
    gestor: await createTestSession(client, gestor, env.jwtSecret),
    colaborador: await createTestSession(client, colaborador, env.jwtSecret),
  };
  const hora = (data, status = "PENDENTE") =>
    client.apontamentoHora.create({
      data: {
        colaboradorId: pessoa.id,
        projetoId: projeto.id,
        data: new Date(data),
        horas: 2,
        status,
        descricao: `Horas de ${data}`,
      },
    });
  const pendenteOutubro = await hora("2026-10-10");
  const aprovadaOutubro = await hora("2026-10-31", "APROVADO");
  const novembro = await hora("2026-11-02", "APROVADO");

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
    // Só meses terminados e sem horas Pendentes.
    const atual = new Date().toISOString().slice(0, 7);
    assert.equal((await chamar("gestor", `/fechamentos/${atual}`, "POST")).status, 409);
    assert.equal((await chamar("gestor", "/fechamentos/2026-13", "POST")).status, 400);
    assert.equal((await chamar("colaborador", "/fechamentos/2026-10", "POST")).status, 403);
    const comPendente = await chamar("gestor", "/fechamentos/2026-10", "POST");
    assert.equal(comPendente.status, 409);
    assert.match(comPendente.corpo.message, /Ainda há 1 apontamento pendente em 10\/2026/);
    assert.deepEqual(
      (await chamar("gestor", "/apontamentos/aprovacao", "POST", { ids: [pendenteOutubro.id] }))
        .corpo,
      { aprovados: 1, ignorados: 0 },
    );
    const fechado = await chamar("gestor", "/fechamentos/2026-10", "POST");
    assert.equal(fechado.status, 201);
    assert.equal(fechado.corpo.fechadoPor.nomeUsuario, "gestor-teste");
    assert.equal((await chamar("gestor", "/fechamentos/2026-10", "POST")).status, 409);

    const resumo = await chamar("gestor", "/fechamentos?meses=3");
    assert.equal(resumo.status, 200);
    const outubro = resumo.corpo.find((mes) => mes.competencia === "2026-10");
    assert.equal(outubro.fechado, true);
    assert.equal(outubro.terminado, true);
    assert.deepEqual(outubro.porStatus.APROVADO, { quantidade: 2, horas: 4 });
    assert.equal(resumo.corpo[0].competencia, atual);
    assert.equal(resumo.corpo[0].terminado, false);

    // Mês fechado: nada entra, sai ou muda, por nenhum caminho; só o status.
    const pelaTela = await chamar("colaborador", "/minhas-horas", "POST", {
      projetoId: projeto.id,
      data: "2026-10-15",
      horas: 1,
      descricao: "Lançamento atrasado",
    });
    assert.equal(pelaTela.status, 409);
    assert.match(pelaTela.corpo.message, /^O mês 10\/2026 está fechado/);
    assert.equal(
      (
        await chamar("gestor", "/apontamentos", "POST", {
          colaboradorId: pessoa.id,
          projetoId: projeto.id,
          data: "2026-10-15",
          horas: 1,
          descricao: "Lançamento atrasado",
        })
      ).status,
      409,
    );
    assert.equal(
      (await chamar("gestor", `/apontamentos/${aprovadaOutubro.id}`, "PUT", { horas: 3 })).status,
      409,
    );
    assert.equal(
      (await chamar("gestor", `/apontamentos/${aprovadaOutubro.id}`, "DELETE")).status,
      409,
    );
    assert.equal(
      (await chamar("gestor", `/apontamentos/${novembro.id}`, "PUT", { data: "2026-10-20" }))
        .status,
      409,
    );
    await assert.rejects(hora("2026-10-05"), /CODEBI_MES_FECHADO: 2026-10/);
    await assert.rejects(
      client.apontamentoHora.update({
        where: { id: aprovadaOutubro.id },
        data: { descricao: "x" },
      }),
      /CODEBI_MES_FECHADO/,
    );
    const soStatus = await chamar("gestor", `/apontamentos/${aprovadaOutubro.id}`, "PUT", {
      status: "PENDENTE",
    });
    assert.equal(soStatus.status, 200);
    await client.apontamentoHora.update({
      where: { id: aprovadaOutubro.id },
      data: { status: "APROVADO" },
    });
    // Novembro segue aberto.
    assert.equal(
      (await chamar("gestor", `/apontamentos/${novembro.id}`, "PUT", { horas: 3 })).status,
      200,
    );

    // Só o Administrador reabre; depois de reaberto, as horas voltam a entrar.
    assert.equal((await chamar("gestor", "/fechamentos/2026-10", "DELETE")).status, 403);
    assert.equal((await chamar("admin", "/fechamentos/2026-10", "DELETE")).status, 204);
    assert.equal((await chamar("admin", "/fechamentos/2026-10", "DELETE")).status, 409);
    const registro = await client.fechamentoMes.findUnique({ where: { competencia: "2026-10" } });
    assert.equal(registro.reabertoPorId, administrador.id);
    const atrasado = await chamar("colaborador", "/minhas-horas", "POST", {
      projetoId: projeto.id,
      data: "2026-10-15",
      horas: 1,
      descricao: "Lançamento atrasado",
    });
    assert.equal(atrasado.status, 201);
    assert.equal((await chamar("gestor", "/fechamentos/2026-10", "POST")).status, 409);
    await chamar("gestor", "/apontamentos/aprovacao", "POST", { ids: [atrasado.corpo.id] });
    const refechado = await chamar("gestor", "/fechamentos/2026-10", "POST");
    assert.equal(refechado.status, 201);
    assert.equal(refechado.corpo.reabertoEm, null);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  console.log(
    "OK: fechamento só de mês terminado e sem pendentes, gatilho trava lançar/alterar/excluir/mover (API, Minhas horas e SQL direto), status liberado, reabertura só do Administrador e novo fechamento.",
  );
} finally {
  await client?.$disconnect();
  if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.$disconnect();
  const resolvedProject = path.resolve(temporaryProject);
  if (
    path.dirname(resolvedProject) === path.resolve(tmpdir()) &&
    path.basename(resolvedProject).startsWith("code-bi-fechamento-")
  )
    rmSync(resolvedProject, { recursive: true, force: true });
}
