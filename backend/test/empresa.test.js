import assert from "node:assert/strict";
import test from "node:test";
import {
  SIMBOLO_MOEDA,
  SLUG_SISTEMA,
  formatarMoeda,
  hojeNoFuso,
  inicioDoDiaNoFuso,
} from "../src/utils/empresa.js";

test("hoje no fuso da empresa vira o dia só à meia-noite local", () => {
  // 02:30 UTC de 27/11 ainda é 26/11 em Brasília (UTC-3).
  assert.equal(hojeNoFuso(new Date("2026-11-27T02:30:00Z"), "America/Sao_Paulo"), "2026-11-26");
  assert.equal(hojeNoFuso(new Date("2026-11-27T03:00:00Z"), "America/Sao_Paulo"), "2026-11-27");
  assert.equal(hojeNoFuso(new Date("2026-11-27T02:30:00Z"), "Europe/Lisbon"), "2026-11-27");
});

test("início do dia no fuso considera o deslocamento e o horário de verão", () => {
  assert.equal(
    inicioDoDiaNoFuso("2026-11-26", "America/Sao_Paulo").toISOString(),
    "2026-11-26T03:00:00.000Z",
  );
  // Nova York: -5 no inverno e -4 no verão.
  assert.equal(
    inicioDoDiaNoFuso("2026-01-15", "America/New_York").toISOString(),
    "2026-01-15T05:00:00.000Z",
  );
  assert.equal(
    inicioDoDiaNoFuso("2026-07-15", "America/New_York").toISOString(),
    "2026-07-15T04:00:00.000Z",
  );
  assert.equal(inicioDoDiaNoFuso("2026-07-15", "UTC").toISOString(), "2026-07-15T00:00:00.000Z");
  assert.equal(
    inicioDoDiaNoFuso("2026-07-15", "Asia/Tokyo").toISOString(),
    "2026-07-14T15:00:00.000Z",
  );
});

test("moeda e nome do sistema seguem o padrão quando o .env não define", () => {
  assert.equal(SIMBOLO_MOEDA, "R$");
  assert.match(formatarMoeda(1234.5), /^R\$\s1\.234,50$/);
  assert.equal(SLUG_SISTEMA, "codebi");
});
