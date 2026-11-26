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
const schema = `perfis_test_${Date.now().toString(36)}`;
if (!/^perfis_test_[a-z0-9]+$/.test(schema)) throw new Error("Schema temporário inválido.");
const admin = criarPrismaClient();
let client;
let created = false;
const temporaryProject = mkdtempSync(path.join(tmpdir(), "code-bi-perfis-"));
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
      nome: "Projeto das horas",
      tipoContrato: "ESCOPO_FECHADO",
      horasContratadas: 100,
      valorProjeto: 1000,
      dataInicio: new Date("2026-09-01"),
    },
  });
  const tarefa = await client.tarefa.create({
    data: { projetoId: projeto.id, titulo: "Tela de login" },
  });
  const [ana, bruno, carla] = await Promise.all(
    ["Ana Lima", "Bruno Souza", "Carla Dias"].map((nomeCompleto, indice) =>
      client.colaborador.create({
        data: {
          nomeCompleto,
          email: `pessoa${indice}@example.local`,
          cargo: "Desenvolvedor",
          departamento: "Tecnologia",
        },
      }),
    ),
  );
  for (const pessoa of [ana, bruno])
    await client.projetoColaborador.create({
      data: {
        projetoId: projeto.id,
        colaboradorId: pessoa.id,
        papel: "Desenvolvedor",
        dataEntrada: new Date("2026-09-01"),
      },
    });

  // O banco recusa o perfil Colaborador sem o vínculo, mesmo fora da API.
  await assert.rejects(
    client.usuario.create({
      data: {
        nomeUsuario: "sem-vinculo",
        email: "sem-vinculo@example.local",
        senhaHash: "x",
        perfil: "COLABORADOR",
      },
    }),
    /usuarios_colaborador_vinculado_check/,
  );

  const conta = (nomeUsuario, dados = {}) =>
    client.usuario.create({
      data: { nomeUsuario, email: `${nomeUsuario}@example.local`, senhaHash: "x", ...dados },
    });
  const administrador = await conta("admin-teste");
  const gestor = await conta("gestor-teste", { perfil: "GESTOR" });
  const colaborador = await conta("ana-teste", { perfil: "COLABORADOR", colaboradorId: ana.id });
  const tokens = {
    admin: await createTestSession(client, administrador, env.jwtSecret),
    gestor: await createTestSession(client, gestor, env.jwtSecret),
    colaborador: await createTestSession(client, colaborador, env.jwtSecret),
  };

  // E-mails ficam numa lista em vez de sair pelo SMTP.
  const { emailService } = await import("../src/services/emailService.js");
  const emails = [];
  emailService.enviar = async (mensagem) => {
    emails.push(mensagem);
  };
  const esperarEmails = async (quantidade) => {
    for (let tentativa = 0; tentativa < 50 && emails.length < quantidade; tentativa++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    return emails;
  };
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const chamar = async (quem, rota, method = "GET", corpo) => {
    const resposta = await fetch(base + rota, {
      method,
      headers: {
        ...(quem ? { Authorization: `Bearer ${tokens[quem] ?? quem}` } : {}),
        "Content-Type": "application/json",
      },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    const texto = await resposta.text();
    return { status: resposta.status, corpo: texto ? JSON.parse(texto) : null };
  };

  try {
    // Acesso por perfil.
    assert.equal((await chamar("colaborador", "/dashboard")).status, 403);
    assert.equal((await chamar("colaborador", "/clientes")).status, 403);
    assert.equal((await chamar("colaborador", "/apontamentos")).status, 403);
    assert.equal((await chamar("colaborador", "/usuarios")).status, 403);
    assert.equal((await chamar("gestor", "/usuarios")).status, 403);
    assert.equal((await chamar("gestor", "/clientes")).status, 200);
    const lista = await chamar("admin", "/usuarios");
    assert.equal(lista.status, 200);
    assert.equal(lista.corpo.length, 3);
    assert.ok(lista.corpo.every((usuario) => !("senhaHash" in usuario)));
    const eu = await chamar("colaborador", "/auth/me");
    assert.equal(eu.corpo.user.perfil, "COLABORADOR");
    assert.equal(eu.corpo.user.colaboradorId, ana.id);

    // Minhas horas: projetos da equipe e lançamento sempre no próprio nome e Pendente.
    const projetos = await chamar("colaborador", "/minhas-horas/projetos");
    assert.equal(projetos.status, 200);
    assert.deepEqual(
      projetos.corpo.map((item) => [item.nome, item.cliente, item.tarefas.length]),
      [["Projeto das horas", "Cliente de teste", 1]],
    );
    const lancamento = {
      projetoId: projeto.id,
      tarefaId: tarefa.id,
      data: "2026-10-01",
      horas: 2.5,
      descricao: "Reunião de alinhamento",
    };
    const criado = await chamar("colaborador", "/minhas-horas", "POST", lancamento);
    assert.equal(criado.status, 201);
    assert.equal(criado.corpo.colaboradorId, ana.id);
    assert.equal(criado.corpo.status, "PENDENTE");
    assert.equal(
      (
        await chamar("colaborador", "/minhas-horas", "POST", {
          ...lancamento,
          colaboradorId: bruno.id,
        })
      ).status,
      400,
    );
    assert.equal(
      (await chamar("colaborador", "/minhas-horas", "POST", { ...lancamento, status: "APROVADO" }))
        .status,
      400,
    );
    const horasDoBruno = await client.apontamentoHora.create({
      data: {
        colaboradorId: bruno.id,
        projetoId: projeto.id,
        data: new Date("2026-10-01"),
        horas: 3,
        descricao: "Horas do Bruno",
      },
    });
    const minhas = await chamar("colaborador", "/minhas-horas");
    assert.equal(minhas.corpo.total, 1);
    assert.deepEqual(
      minhas.corpo.itens.map((item) => item.id),
      [criado.corpo.id],
    );
    assert.equal(
      (await chamar("colaborador", `/minhas-horas/${horasDoBruno.id}`, "PUT", { horas: 1 })).status,
      404,
    );
    assert.equal(
      (await chamar("colaborador", `/minhas-horas/${horasDoBruno.id}`, "DELETE")).status,
      404,
    );
    const editado = await chamar("colaborador", `/minhas-horas/${criado.corpo.id}`, "PUT", {
      horas: 3,
    });
    assert.equal(editado.status, 200);
    assert.equal(Number(editado.corpo.horas), 3);
    const historico = await client.historicoApontamento.findFirst({
      where: { apontamentoId: criado.corpo.id },
    });
    assert.equal(historico.usuarioId, colaborador.id);

    // Depois de aprovadas, as horas ficam com o gestor.
    await client.apontamentoHora.update({
      where: { id: criado.corpo.id },
      data: { status: "APROVADO" },
    });
    const travado = await chamar("colaborador", `/minhas-horas/${criado.corpo.id}`, "PUT", {
      horas: 4,
    });
    assert.equal(travado.status, 409);
    assert.equal(
      (await chamar("colaborador", `/minhas-horas/${criado.corpo.id}`, "DELETE")).status,
      409,
    );
    const outro = await chamar("colaborador", "/minhas-horas", "POST", {
      ...lancamento,
      data: "2026-10-02",
    });
    assert.equal(
      (await chamar("colaborador", `/minhas-horas/${outro.corpo.id}`, "DELETE")).status,
      204,
    );
    assert.equal(await client.apontamentoHora.count({ where: { colaboradorId: ana.id } }), 1);
    // Fora da equipe, a regra do lançamento continua valendo.
    const semEquipe = await conta("carla-teste", {
      perfil: "COLABORADOR",
      colaboradorId: carla.id,
    });
    tokens.carla = await createTestSession(client, semEquipe, env.jwtSecret);
    assert.equal((await chamar("carla", "/minhas-horas/projetos")).corpo.length, 0);
    const foraDaEquipe = await chamar("carla", "/minhas-horas", "POST", lancamento);
    assert.equal(foraDaEquipe.status, 409);
    assert.match(foraDaEquipe.corpo.message, /não está na equipe/);
    // Antes de entrar na equipe também não.
    assert.equal(
      (await chamar("colaborador", "/minhas-horas", "POST", { ...lancamento, data: "2026-08-31" }))
        .status,
      409,
    );
    // Conta sem vínculo (gestor) não usa Minhas horas.
    assert.equal((await chamar("gestor", "/minhas-horas")).status, 403);

    // Aprovação em lote: só gestores e administradores; aprova o que ainda está Pendente e registra
    // no histórico quem aprovou.
    const pendentes = [];
    for (const dia of ["2026-10-05", "2026-10-06", "2026-10-07"])
      pendentes.push(
        await client.apontamentoHora.create({
          data: {
            colaboradorId: ana.id,
            projetoId: projeto.id,
            data: new Date(dia),
            horas: 1,
            descricao: `Pendente ${dia}`,
          },
        }),
      );
    assert.equal(
      (await chamar("colaborador", "/apontamentos/aprovacao", "POST", { ids: [pendentes[0].id] }))
        .status,
      403,
    );
    assert.equal(
      (
        await chamar("gestor", "/apontamentos/aprovacao", "POST", {
          ids: [pendentes[0].id],
          filtro: { projetoId: projeto.id },
        })
      ).status,
      400,
    );
    const lote = await chamar("gestor", "/apontamentos/aprovacao", "POST", {
      ids: [pendentes[0].id, pendentes[1].id, pendentes[1].id, criado.corpo.id, 999999],
    });
    assert.equal(lote.status, 200);
    assert.deepEqual(lote.corpo, { aprovados: 2, ignorados: 2 });
    // A Ana tem conta: recebe um único resumo das duas aprovações.
    emails.length = 0;
    await esperarEmails(1);
    assert.equal(emails.length, 1);
    assert.equal(emails[0].para, "ana-teste@example.local");
    assert.match(emails[0].texto, /gestor-teste aprovou 2 lançamentos seus, somando 2,00 h/);
    const aprovacoes = await client.historicoApontamento.findMany({
      where: { apontamentoId: { in: [pendentes[0].id, pendentes[1].id] } },
    });
    assert.equal(aprovacoes.length, 2);
    assert.ok(
      aprovacoes.every(
        (linha) =>
          linha.usuarioId === gestor.id &&
          linha.status === "APROVADO" &&
          linha.dadosAnteriores.status === "PENDENTE",
      ),
    );
    // Pelo filtro: aprova as pendentes restantes daquele colaborador (a do Bruno fica).
    const { apontamentosService } = await import("../src/services/apontamentosService.js");
    await assert.rejects(
      apontamentosService.aprovarEmLote({ filtro: { projetoId: projeto.id } }, gestor, 1),
      /mais de 1 horas pendentes/,
    );
    const porFiltro = await chamar("admin", "/apontamentos/aprovacao", "POST", {
      filtro: { colaboradorId: ana.id, dataInicio: "2026-10-01", dataFim: "2026-10-31" },
    });
    assert.deepEqual(porFiltro.corpo, { aprovados: 1, ignorados: 0 });
    assert.equal(
      await client.apontamentoHora.count({ where: { colaboradorId: ana.id, status: "PENDENTE" } }),
      0,
    );
    assert.equal(
      (await client.apontamentoHora.findUnique({ where: { id: horasDoBruno.id } })).status,
      "PENDENTE",
    );

    // Gestão de usuários: convite, conflitos e travas do administrador.
    assert.equal(
      (
        await chamar("admin", "/usuarios", "POST", {
          nomeUsuario: "bruno",
          email: "bruno@example.local",
          perfil: "COLABORADOR",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await chamar("admin", "/usuarios", "POST", {
          nomeUsuario: "bruno",
          email: "bruno@example.local",
          perfil: "COLABORADOR",
          colaboradorId: ana.id,
        })
      ).corpo.message,
      "Este colaborador já está vinculado a outra conta.",
    );
    assert.equal(
      (
        await chamar("admin", "/usuarios", "POST", {
          nomeUsuario: "Admin-Teste",
          email: "x@example.local",
          perfil: "GESTOR",
        })
      ).corpo.message,
      "Já existe uma conta com este usuário.",
    );
    const novo = await chamar("admin", "/usuarios", "POST", {
      nomeUsuario: "bruno",
      email: "Bruno@Example.local",
      perfil: "COLABORADOR",
      colaboradorId: bruno.id,
    });
    assert.equal(novo.status, 201);
    assert.equal(novo.corpo.usuario.email, "bruno@example.local");
    const token = new URL(novo.corpo.convite.link).searchParams.get("token");
    assert.ok(token);
    const expira = new Date(novo.corpo.convite.expiraEm).getTime() - Date.now();
    assert.ok(expira > 71 * 3600 * 1000 && expira <= 72 * 3600 * 1000);
    assert.equal(
      (await chamar(null, "/auth/redefinir-senha", "POST", { token, novaSenha: "Convite#2026" }))
        .status,
      200,
    );
    const entrada = await chamar(null, "/auth/login", "POST", {
      login: "bruno",
      senha: "Convite#2026",
    });
    assert.equal(entrada.status, 200);
    assert.equal(entrada.corpo.user.perfil, "COLABORADOR");
    assert.equal(entrada.corpo.user.colaboradorId, bruno.id);

    const autoRebaixar = await chamar("admin", `/usuarios/${administrador.id}`, "PUT", {
      perfil: "GESTOR",
    });
    assert.equal(autoRebaixar.status, 409);
    assert.equal(
      (await chamar("admin", `/usuarios/${administrador.id}`, "PUT", { status: "INATIVO" })).status,
      409,
    );
    assert.equal(
      (await chamar("admin", `/usuarios/${gestor.id}`, "PUT", { perfil: "COLABORADOR" })).status,
      400,
    );
    // O perfil vale já na próxima requisição, sem novo login.
    assert.equal(
      (await chamar("admin", `/usuarios/${colaborador.id}`, "PUT", { perfil: "GESTOR" })).status,
      200,
    );
    assert.equal((await chamar("colaborador", "/clientes")).status, 200);
    assert.equal(
      (await chamar("admin", `/usuarios/${colaborador.id}`, "PUT", { status: "INATIVO" })).status,
      200,
    );
    assert.equal((await chamar("colaborador", "/minhas-horas")).status, 401);
    assert.equal(
      (await chamar("admin", `/usuarios/${colaborador.id}/convite`, "POST")).status,
      409,
    );
    const reenvio = await chamar("admin", `/usuarios/${gestor.id}/convite`, "POST");
    assert.equal(reenvio.status, 200);
    assert.match(reenvio.corpo.link, /\/redefinir-senha\?token=/);

    // Lembrete semanal: só quem tem conta ativa, está numa equipe de projeto ativo e não lançou
    // horas na semana anterior (o Bruno; a conta da Ana foi inativada e a Carla não tem equipe).
    assert.equal((await chamar("colaborador", "/lembretes/semana")).status, 401);
    const previa = await chamar("gestor", "/lembretes/semana");
    assert.equal(previa.status, 200);
    assert.deepEqual(
      previa.corpo.pessoas.map((pessoa) => [pessoa.nome, pessoa.horas, pessoa.enviadoEm]),
      [["Bruno Souza", 0, null]],
    );
    emails.length = 0;
    const envio = await chamar("gestor", "/lembretes/semana", "POST");
    assert.equal(envio.status, 200);
    assert.equal(envio.corpo.enviados, 1);
    assert.equal(emails[0].para, "bruno@example.local");
    assert.match(emails[0].texto, /você não lançou horas/);
    const deNovo = await chamar("admin", "/lembretes/semana", "POST");
    assert.deepEqual([deNovo.corpo.enviados, deNovo.corpo.jaEnviados], [0, 1]);
    assert.ok((await chamar("gestor", "/lembretes/semana")).corpo.pessoas[0].enviadoEm);

    // Perfil Financeiro: só ele e o Administrador veem remuneração e valor/hora.
    const financeiro = await conta("fin-teste", { perfil: "FINANCEIRO" });
    tokens.financeiro = await createTestSession(client, financeiro, env.jwtSecret);
    assert.equal((await chamar("gestor", "/remuneracoes")).status, 403);
    assert.equal((await chamar("gestor", "/bonificacoes-papeis")).status, 403);
    assert.equal((await chamar("financeiro", "/usuarios")).status, 403);
    const faixa = await chamar("financeiro", "/remuneracoes", "POST", {
      nivel: "Pleno I",
      valorHora: 80,
    });
    assert.equal(faixa.status, 201);
    const vigencia = await chamar(
      "financeiro",
      `/colaboradores/${ana.id}/configuracoes-financeiras`,
      "POST",
      { itemTabelaId: faixa.corpo.id, dataInicio: "2026-09-01" },
    );
    assert.equal(vigencia.status, 201);
    assert.equal(
      (await chamar("gestor", `/colaboradores/${ana.id}/configuracoes-financeiras`)).status,
      403,
    );
    const vigenteDa = async (quem) =>
      (await chamar(quem, "/colaboradores")).corpo.find((pessoa) => pessoa.id === ana.id)
        .configuracoesFinanceiras[0];
    const paraGestor = await vigenteDa("gestor");
    assert.equal(paraGestor.nivelAplicado, "Pleno I");
    assert.ok(!("valorHoraAplicado" in paraGestor) && !("itemTabela" in paraGestor));
    assert.equal(Number((await vigenteDa("financeiro")).valorHoraAplicado), 80);
    const painel = async (quem) =>
      JSON.stringify((await chamar(quem, `/dashboard/colaboradores/${ana.id}`)).corpo);
    assert.doesNotMatch(
      await painel("gestor"),
      /"(valorHora|custo|custoBase|bonificacao|percentual|assertividade)":/,
    );
    assert.match(await painel("financeiro"), /"valorHora":80/);
    assert.match(await painel("financeiro"), /"custoBase":/);
    // No dashboard do projeto, o Gestor vê o custo do projeto, mas não o de cada pessoa ou lançamento.
    const doProjeto = (await chamar("gestor", `/dashboard/projetos/${projeto.id}`)).corpo;
    assert.ok(doProjeto.resumo.custo > 0);
    assert.ok(doProjeto.apontamentos.length > 0);
    assert.ok(
      doProjeto.apontamentos.every((linha) => !("custo" in linha) && !("custoBase" in linha)),
    );
    assert.ok(doProjeto.colaboradores.every((pessoa) => !("custo" in pessoa)));
    const doProjetoFinanceiro = (await chamar("financeiro", `/dashboard/projetos/${projeto.id}`))
      .corpo;
    assert.ok(doProjetoFinanceiro.apontamentos.some((linha) => linha.custo > 0));
    const ExcelJS = (await import("exceljs")).default;
    const cabecalhos = async (quem) => {
      const resposta = await fetch(`${base}/relatorios/indicadores.xlsx`, {
        headers: { Authorization: `Bearer ${tokens[quem]}` },
      });
      const pasta = new ExcelJS.Workbook();
      await pasta.xlsx.load(Buffer.from(await resposta.arrayBuffer()));
      return [
        ...pasta.getWorksheet("Apontamentos").getRow(1).values.filter(Boolean),
        ...pasta.getWorksheet("Colaboradores").getRow(1).values.filter(Boolean),
      ];
    };
    const doGestor = await cabecalhos("gestor");
    assert.ok(!doGestor.includes("Valor/hora (R$)"));
    assert.ok(!doGestor.some((titulo) => /custo|bonificação/i.test(titulo)));
    assert.ok((await cabecalhos("financeiro")).includes("Valor/hora (R$)"));
    // Relatório gerado: o Gestor baixa o Excel sem a coluna de custo dos apontamentos.
    const gerado = await chamar("financeiro", "/relatorios", "POST", {
      projetoIds: [projeto.id],
      blocos: ["PROJETOS", "APONTAMENTOS"],
    });
    assert.equal(gerado.status, 201);
    const colunasDoGerado = async (quem) => {
      const resposta = await fetch(`${base}/relatorios/${gerado.corpo.id}/xlsx`, {
        headers: { Authorization: `Bearer ${tokens[quem]}` },
      });
      const pasta = new ExcelJS.Workbook();
      await pasta.xlsx.load(Buffer.from(await resposta.arrayBuffer()));
      const aba = pasta.worksheets.find((folha) => /apontamentos/i.test(folha.name));
      const valores = [];
      aba.eachRow((linha) => valores.push(...linha.values.filter((v) => typeof v === "string")));
      return valores;
    };
    assert.ok((await colunasDoGerado("financeiro")).includes("Custo"));
    assert.ok(!(await colunasDoGerado("gestor")).includes("Custo"));
    const geradoNaTela = (await chamar("gestor", `/relatorios/${gerado.corpo.id}`)).corpo;
    assert.doesNotMatch(JSON.stringify(geradoNaTela.conteudo.dados.APONTAMENTOS), /"custo"/);
    assert.match(JSON.stringify(geradoNaTela.conteudo.dados.PROJETOS), /"custo"/);
    assert.equal(
      (
        await chamar("admin", "/usuarios", "POST", {
          nomeUsuario: "fin2",
          email: "fin2@example.local",
          perfil: "FINANCEIRO",
        })
      ).status,
      201,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  console.log(
    "OK: perfis por rota (inclusive Financeiro e valor/hora oculto do Gestor), aprovação em lote (marcadas e por filtro, com histórico e aviso por e-mail), lembrete semanal sem repetição, vínculo obrigatório no banco, Minhas horas só do próprio colaborador e só pendentes, convite com senha criada pela pessoa, conflitos e travas do administrador.",
  );
} finally {
  await client?.$disconnect();
  if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.$disconnect();
  const resolvedProject = path.resolve(temporaryProject);
  if (
    path.dirname(resolvedProject) === path.resolve(tmpdir()) &&
    path.basename(resolvedProject).startsWith("code-bi-perfis-")
  )
    rmSync(resolvedProject, { recursive: true, force: true });
}
