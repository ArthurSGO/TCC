/**
 * Rótulos e formatos usados na tela de Relatórios e na prévia do relatório.
 */

import { STATUS_HORAS } from "../../config/blocosRelatorio.js";
import { empresa } from "../../config/empresa.js";

export const TIPOS_OCORRENCIA = {
  SEM_REMUNERACAO: "Sem valor/hora",
  SEM_VINCULO: "Sem participação na equipe",
  SEM_TAREFA: "Horas sem tarefa",
  SEM_ESTIMATIVA: "Tarefa sem estimativa",
  CONCLUIDA_SEM_HORAS: "Tarefa concluída sem horas",
};
export const ROTULO_STATUS_HORAS = Object.fromEntries(
  STATUS_HORAS.map((item) => [item.value, item.label]),
);
export const TODOS_STATUS = STATUS_HORAS.map((item) => item.value);
// Na prévia, listas longas mostram as primeiras linhas; o PDF e o Excel trazem todas.
export const LIMITE_LINHAS_PREVIA = 200;

export const number = (value) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
export const money = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: empresa.moeda }).format(value);
export const percent = (value) => (value == null ? "Indisponível" : `${number(value)}%`);
export const dataBr = (value) => value.slice(0, 10).split("-").reverse().join("/");
export const mesBr = (mes) => `${mes.slice(5, 7)}/${mes.slice(0, 4)}`;
export const dataHora = (value) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: empresa.fuso,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));

export function textoPeriodo({ dataInicio, dataFim }) {
  if (dataInicio && dataFim) return `${dataBr(dataInicio)} a ${dataBr(dataFim)}`;
  if (dataInicio) return `A partir de ${dataBr(dataInicio)}`;
  if (dataFim) return `Até ${dataBr(dataFim)}`;
  return "Todos os períodos";
}
