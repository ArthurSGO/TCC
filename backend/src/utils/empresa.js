/**
 * Fuso, moeda e nome do sistema da empresa da instalação (EMPRESA_FUSO, EMPRESA_MOEDA e
 * NOME_SISTEMA no .env). Concentra as contas de "que dia é hoje" e de início do dia no fuso, para
 * nenhum serviço depender de um fuso fixo.
 */

import { env } from "../config/env.js";

export const NOME_SISTEMA = env.empresa.nomeSistema;
export const FUSO = env.empresa.fuso;
export const MOEDA = env.empresa.moeda;

// Nome do sistema em minúsculas e sem espaços, para nomes de arquivo ("CODE BI" -> "codebi").
export const SLUG_SISTEMA =
  NOME_SISTEMA.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "") || "sistema";

const formatoMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: MOEDA });
export const formatarMoeda = (valor) => formatoMoeda.format(valor);
// Símbolo da moeda em português (R$, US$, €...), usado nos títulos e formatos das planilhas.
export const SIMBOLO_MOEDA =
  formatoMoeda.formatToParts(0).find((parte) => parte.type === "currency")?.value ?? MOEDA;

// Partes da data e hora no fuso da empresa (ano, mês, dia, hora, minuto, segundo, dia da semana).
export function partesNoFuso(instante = new Date(), fuso = FUSO) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: fuso,
      hourCycle: "h23",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(instante)
      .map((parte) => [parte.type, parte.value]),
  );
}

// Dia de hoje (AAAA-MM-DD) no fuso da empresa.
export function hojeNoFuso(agora = new Date(), fuso = FUSO) {
  const { year, month, day } = partesNoFuso(agora, fuso);
  return `${year}-${month}-${day}`;
}

// Diferença, em minutos, entre o relógio do fuso e o UTC naquele instante (-180 em Brasília).
function deslocamento(instante, fuso) {
  const p = partesNoFuso(instante, fuso);
  const comoUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60000);
}

// Instante em que o dia (AAAA-MM-DD) começa no fuso da empresa, considerando horário de verão.
export function inicioDoDiaNoFuso(dia, fuso = FUSO) {
  const meiaNoiteUtc = Date.parse(`${dia}T00:00:00.000Z`);
  let instante = meiaNoiteUtc - deslocamento(new Date(meiaNoiteUtc), fuso) * 60000;
  const corrigido = meiaNoiteUtc - deslocamento(new Date(instante), fuso) * 60000;
  if (corrigido !== instante) instante = corrigido;
  return new Date(instante);
}

// Data e hora curtas em português no fuso da empresa (ex.: 26/11/2026 14:30).
export const dataHoraNoFuso = (valor) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(valor));
