import { test } from "node:test";
import assert from "node:assert/strict";

const { env } = await import("../src/config/env.js");
const { avisosService, semanaAnterior, abaixoDaMeta } =
  await import("../src/services/avisosService.js");
const { avisosRepository } = await import("../src/repositories/avisosRepository.js");
const { emailService } = await import("../src/services/emailService.js");

function simular({ contas = [], candidatos = [], reservados = new Set(), falharPara = [] } = {}) {
  const original = {
    repo: { ...avisosRepository },
    enviar: emailService.enviar,
    avisos: env.emailAvisos,
  };
  const enviados = [];
  const cancelados = [];
  env.emailAvisos = true;
  avisosRepository.contasDosColaboradores = async (ids) =>
    contas.filter((conta) => ids.includes(conta.colaboradorId));
  avisosRepository.candidatosLembrete = async () => candidatos;
  avisosRepository.enviosDaSemana = async () => [];
  avisosRepository.reservarEnvio = async ({ colaboradorId }) => {
    if (reservados.has(colaboradorId)) return false;
    reservados.add(colaboradorId);
    return true;
  };
  avisosRepository.cancelarEnvio = async (semana, colaboradorId) => cancelados.push(colaboradorId);
  emailService.enviar = async (mensagem) => {
    if (falharPara.includes(mensagem.para)) throw new Error("SMTP fora do ar");
    enviados.push(mensagem);
  };
  return {
    enviados,
    cancelados,
    restaurar() {
      Object.assign(avisosRepository, original.repo);
      emailService.enviar = original.enviar;
      env.emailAvisos = original.avisos;
    },
  };
}

test("semana anterior vai de segunda a domingo, qualquer que seja o dia de hoje", () => {
  for (const hoje of ["2026-11-23", "2026-11-26", "2026-11-29"]) {
    const { inicio, fim } = semanaAnterior(new Date(`${hoje}T00:00:00.000Z`));
    assert.equal(inicio.toISOString().slice(0, 10), "2026-11-16");
    assert.equal(fim.toISOString().slice(0, 10), "2026-11-22");
  }
});

test("meta 0 avisa só quem não lançou nada; meta positiva avisa quem ficou abaixo", () => {
  assert.equal(abaixoDaMeta(0, 0), true);
  assert.equal(abaixoDaMeta(0.5, 0), false);
  assert.equal(abaixoDaMeta(39.5, 40), true);
  assert.equal(abaixoDaMeta(40, 40), false);
});

test("aviso de aprovação: um e-mail por pessoa com conta, somando as horas", async () => {
  const simulacao = simular({
    contas: [
      { id: 10, nomeUsuario: "ana", email: "ana@x.local", colaboradorId: 1 },
      { id: 11, nomeUsuario: "gestor", email: "gestor@x.local", colaboradorId: 3 },
    ],
  });
  try {
    const enviados = await avisosService.horasAprovadas(
      [
        { colaboradorId: 1, horas: "2.5" },
        { colaboradorId: 1, horas: 1 },
        { colaboradorId: 2, horas: 8 },
        { colaboradorId: 3, horas: 4 },
      ],
      { id: 11, nomeUsuario: "gestor" },
    );
    assert.equal(enviados, 1);
    assert.equal(simulacao.enviados[0].para, "ana@x.local");
    assert.match(simulacao.enviados[0].texto, /gestor aprovou 2 lançamentos seus, somando 3,50 h/);
    assert.match(simulacao.enviados[0].html, /\/minhas-horas/);
  } finally {
    simulacao.restaurar();
  }
});

test("lembrete: só abaixo da meta, sem repetir, e libera a reserva quando o e-mail falha", async () => {
  const pessoa = (colaboradorId, email, horas) => ({
    colaboradorId,
    nomeCompleto: `Pessoa ${colaboradorId}`,
    nomeUsuario: `p${colaboradorId}`,
    email,
    horas,
  });
  const simulacao = simular({
    candidatos: [
      pessoa(1, "um@x.local", 0),
      pessoa(2, "dois@x.local", 12),
      pessoa(3, "tres@x.local", 0),
      pessoa(4, "quatro@x.local", 0),
    ],
    reservados: new Set([3]),
    falharPara: ["quatro@x.local"],
  });
  try {
    const resultado = await avisosService.enviarLembretes(new Date("2026-11-26T00:00:00.000Z"));
    assert.deepEqual(resultado, {
      inicio: "2026-11-16",
      fim: "2026-11-22",
      enviados: 1,
      jaEnviados: 1,
      falhas: 1,
    });
    assert.equal(simulacao.enviados[0].para, "um@x.local");
    assert.match(simulacao.enviados[0].assunto, /semana de 16\/11\/2026 a 22\/11\/2026/);
    assert.match(simulacao.enviados[0].texto, /você não lançou horas/);
    assert.deepEqual(simulacao.cancelados, [4]);
  } finally {
    simulacao.restaurar();
  }
});

test("com os avisos desligados nada é enviado", async () => {
  const simulacao = simular({
    contas: [{ id: 1, nomeUsuario: "a", email: "a@x", colaboradorId: 1 }],
  });
  env.emailAvisos = false;
  try {
    assert.equal(await avisosService.horasAprovadas([{ colaboradorId: 1, horas: 1 }], null), 0);
    assert.equal(simulacao.enviados.length, 0);
  } finally {
    simulacao.restaurar();
  }
});
