import { test } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = "test-secret-only";
process.env.CORS_ORIGINS = "http://localhost:5173, http://127.0.0.1:5173/";
const { app } = await import("../src/app.js");
const { problemaSegredoJwt } = await import("../src/config/env.js");
const { tratarErros } = await import("../src/http/middlewares/tratamentoErros.js");
const { ErroHttp } = await import("../src/utils/ErroHttp.js");

async function servidor(fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("CORS libera só os endereços configurados do front", async () => {
  await servidor(async (base) => {
    const liberado = await fetch(`${base}/api/health`, {
      headers: { Origin: "http://127.0.0.1:5173" },
    });
    assert.equal(liberado.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
    const outro = await fetch(`${base}/api/health`, { headers: { Origin: "https://outro.site" } });
    assert.equal(outro.headers.get("access-control-allow-origin"), null);
  });
});

test("segredo do JWT é obrigatório e forte em produção", () => {
  assert.match(problemaSegredoJwt({ jwtSecret: undefined, nodeEnv: "development" }), /JWT_SECRET/);
  assert.equal(problemaSegredoJwt({ jwtSecret: "dev-secret", nodeEnv: "development" }), null);
  assert.match(problemaSegredoJwt({ jwtSecret: "dev-secret", nodeEnv: "production" }), /32/);
  assert.match(problemaSegredoJwt({ jwtSecret: "curto", nodeEnv: "production" }), /32/);
  assert.equal(problemaSegredoJwt({ jwtSecret: "x".repeat(32), nodeEnv: "production" }), null);
});

function responder(error) {
  const resposta = {};
  const response = {
    status(code) {
      resposta.status = code;
      return this;
    },
    json(body) {
      resposta.body = body;
      return this;
    },
  };
  const original = console.error;
  console.error = () => {};
  try {
    tratarErros(error, { method: "GET", originalUrl: "/api/teste" }, response);
  } finally {
    console.error = original;
  }
  return resposta;
}

test("erro inesperado responde 500 sem mensagem interna nem stack", () => {
  const { status, body } = responder(new TypeError("Cannot read properties of undefined (x)"));
  assert.equal(status, 500);
  assert.deepEqual(body, { message: "Erro interno do servidor." });
});

test("erro de regra de negócio mantém status e mensagem", () => {
  const { status, body } = responder(new ErroHttp(422, "Período inválido.", { campo: "data" }));
  assert.equal(status, 422);
  assert.deepEqual(body, { message: "Período inválido.", details: { campo: "data" } });
});

test("respostas trazem cabeçalhos de segurança e não anunciam o Express", async () => {
  await servidor(async (base) => {
    const resposta = await fetch(`${base}/api/health`);
    assert.equal(resposta.headers.get("x-content-type-options"), "nosniff");
    assert.equal(resposta.headers.get("x-frame-options"), "DENY");
    assert.equal(resposta.headers.get("referrer-policy"), "no-referrer");
    assert.match(resposta.headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.equal(resposta.headers.get("x-powered-by"), null);
  });
});

test("/health/pronto informa se o banco responde", async () => {
  const { default: prisma } = await import("../src/config/prisma.js");
  const original = prisma.$queryRaw;
  try {
    await servidor(async (base) => {
      prisma.$queryRaw = async () => [{ "?column?": 1 }];
      const ok = await fetch(`${base}/api/health/pronto`);
      assert.equal(ok.status, 200);
      assert.deepEqual(await ok.json(), { status: "ok", banco: "ok" });
      prisma.$queryRaw = async () => {
        throw new Error("Can't reach database server");
      };
      const fora = await fetch(`${base}/api/health/pronto`);
      assert.equal(fora.status, 503);
      assert.deepEqual(await fora.json(), { status: "indisponivel", banco: "indisponivel" });
    });
  } finally {
    prisma.$queryRaw = original;
  }
});

test("Gestor não recebe valor/hora nem custo por pessoa ou por lançamento", async () => {
  const { semSalarios } = await import("../src/http/middlewares/ocultarSalarios.js");
  assert.deepEqual(
    semSalarios({
      resumo: { custo: 500, horas: 10 },
      projetos: [{ id: 1, nome: "P", custo: 500, custoBase: 450 }],
      apontamentos: [
        {
          id: 9,
          colaboradorId: 3,
          horas: 1.5,
          valorHora: 80,
          custoBase: 120,
          percentual: 10,
          custo: 132,
        },
      ],
      colaboradores: [{ id: 3, nome: "Ana", horas: 1.5, custo: 132, bonificacao: 12 }],
      configuracoesFinanceiras: [
        { nivelAplicado: "Pleno I", valorHoraAplicado: 80, itemTabela: {} },
      ],
      ocorrencias: [{ tipo: "SEM_TAREFA", colaborador: "Ana" }],
    }),
    {
      resumo: { custo: 500, horas: 10 },
      projetos: [{ id: 1, nome: "P", custo: 500, custoBase: 450 }],
      apontamentos: [{ id: 9, colaboradorId: 3, horas: 1.5 }],
      colaboradores: [{ id: 3, nome: "Ana", horas: 1.5 }],
      configuracoesFinanceiras: [{ nivelAplicado: "Pleno I" }],
      ocorrencias: [{ tipo: "SEM_TAREFA", colaborador: "Ana" }],
    },
  );
  // No dashboard de uma pessoa, nenhum custo, bônus, orçamento ou assertividade.
  assert.deepEqual(
    semSalarios(
      {
        resumo: { horas: 10, custo: 500, assertividade: 90, totalOcorrencias: 2 },
        projetos: [{ id: 1, nome: "P", horas: 10, custo: 500, orcamento: 9000 }],
      },
      { tudo: true },
    ),
    {
      resumo: { horas: 10, totalOcorrencias: 2 },
      projetos: [{ id: 1, nome: "P", horas: 10 }],
    },
  );
});
