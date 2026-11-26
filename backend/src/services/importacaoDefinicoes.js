/**
 * Definições da importação de horas por planilha, comuns à leitura e ao modelo para download:
 * nomes das abas, limites, colunas esperadas e o nome exibido de cada cadastro.
 */

import { normalizarTexto } from "../utils/planilha.js";

export const ABA_APONTAMENTOS = "Apontamentos";
export const LIMITE_LINHAS = 2000;
export const TAMANHO_MAXIMO = 5 * 1024 * 1024;
// Um .xlsx de 2.000 linhas descompactado fica em poucos megabytes.
export const TAMANHO_MAXIMO_DESCOMPACTADO = 100 * 1024 * 1024;
export const LIMITE_HORAS_DIA = 24;
export const DATA_MINIMA = "2000-01-01";

export const ABA_COMO_USAR = "Como usar";
export const ABA_LISTAS = "Listas";
// Abas que nunca têm apontamentos ("Instruções" é a do modelo antigo).
export const ABAS_DE_APOIO = [ABA_COMO_USAR, "Instruções", ABA_LISTAS];

// Colunas esperadas na aba Apontamentos (a ordem do modelo).
export const COLUNAS = [
  { chave: "data", titulo: "Data", obrigatoria: true, apelidos: ["data", "dia"] },
  {
    chave: "colaborador",
    titulo: "E-mail do colaborador",
    obrigatoria: true,
    apelidos: ["e-mail do colaborador", "email do colaborador", "colaborador", "e-mail", "email"],
  },
  { chave: "projeto", titulo: "Projeto", obrigatoria: true, apelidos: ["projeto"] },
  { chave: "tarefa", titulo: "Tarefa (opcional)", obrigatoria: false, apelidos: ["tarefa"] },
  {
    chave: "horas",
    titulo: "Horas",
    obrigatoria: true,
    apelidos: ["horas", "horas trabalhadas", "quantidade de horas"],
  },
  { chave: "status", titulo: "Status (opcional)", obrigatoria: false, apelidos: ["status"] },
  {
    chave: "descricao",
    titulo: "Descrição",
    obrigatoria: true,
    apelidos: ["descricao", "descricao da atividade", "atividade"],
  },
];

export function agrupar(lista, chave) {
  const mapa = new Map();
  for (const item of lista) {
    const valor = chave(item);
    mapa.set(valor, [...(mapa.get(valor) ?? []), item]);
  }
  return mapa;
}

/** Nome exibido no modelo: o próprio nome, ou "Nome [#id]" quando há nomes repetidos. */
export function referencias(lista, nome) {
  const repetidos = agrupar(lista, (item) => normalizarTexto(nome(item)));
  return new Map(
    lista.map((item) => [
      item.id,
      repetidos.get(normalizarTexto(nome(item))).length > 1
        ? `${nome(item)} [#${item.id}]`
        : nome(item),
    ]),
  );
}
