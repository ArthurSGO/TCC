import { test } from "node:test";
import assert from "node:assert/strict";
import { conferirMesesFechados } from "../src/services/importacaoApontamentosService.js";
import { limitesDoMes } from "../src/services/fechamentosService.js";
import { conflitoCusto } from "../src/utils/conflitoCusto.js";

test("limites do mês incluem o último dia, inclusive em fevereiro", () => {
  assert.deepEqual(limitesDoMes("2026-02"), {
    inicio: new Date("2026-02-01T00:00:00.000Z"),
    fim: new Date("2026-02-28T00:00:00.000Z"),
  });
  assert.equal(limitesDoMes("2028-02").fim.toISOString().slice(0, 10), "2028-02-29");
  assert.equal(limitesDoMes("2026-12").fim.toISOString().slice(0, 10), "2026-12-31");
});

test("importação marca as linhas de meses fechados", () => {
  const linhas = [
    { data: "2026-10-31", erros: [] },
    { data: "2026-11-01", erros: [] },
    { data: null, erros: [] },
  ];
  conferirMesesFechados(linhas, new Set(["2026-10"]));
  assert.match(linhas[0].erros[0].mensagem, /10\/2026 está fechado/);
  assert.equal(linhas[0].erros[0].campo, "data");
  assert.equal(linhas[1].erros.length, 0);
  assert.equal(linhas[2].erros.length, 0);
});

test("erro do gatilho de mês fechado vira 409 com o mês por extenso", () => {
  const erro = conflitoCusto(new Error("... CODEBI_MES_FECHADO: 2026-10 ..."));
  assert.equal(erro.statusCode, 409);
  assert.match(erro.message, /^O mês 10\/2026 está fechado/);
});
