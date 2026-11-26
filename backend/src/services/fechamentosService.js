/**
 * [SERVICE][REGRA] Fechamento do mês. Fechar exige um mês já terminado e sem horas Pendentes;
 * depois de fechado, ninguém lança, altera ou exclui horas com data nele (gatilho
 * mes_fechado_trava no banco), mas aprovar e faturar continuam liberados. Só o Administrador
 * reabre (http/routes/fechamentosRoutes.js).
 */

import { fechamentosRepository } from "../repositories/fechamentosRepository.js";
import { ErroHttp } from "../utils/ErroHttp.js";
import { financeDay, todayFinanceDate } from "../utils/datasFinanceiras.js";

const mesBr = (competencia) => competencia.split("-").reverse().join("/");
const competenciaDe = (dia) => financeDay(dia).slice(0, 7);

// Primeiro e último dia do mês, em datas UTC como as do campo data dos apontamentos.
export function limitesDoMes(competencia) {
  const [ano, mes] = competencia.split("-").map(Number);
  return { inicio: new Date(Date.UTC(ano, mes - 1, 1)), fim: new Date(Date.UTC(ano, mes, 0)) };
}

// Os últimos N meses até o atual, do mais recente para o mais antigo.
function ultimosMeses(quantidade, hoje) {
  const [ano, mes] = competenciaDe(hoje).split("-").map(Number);
  return Array.from({ length: quantidade }, (_, indice) => {
    const data = new Date(Date.UTC(ano, mes - 1 - indice, 1));
    return data.toISOString().slice(0, 7);
  });
}

export const fechamentosService = {
  async resumo({ meses }, hoje = todayFinanceDate()) {
    const lista = ultimosMeses(meses, hoje);
    const { inicio } = limitesDoMes(lista.at(-1));
    const { fim } = limitesDoMes(lista[0]);
    const [linhas, registros] = await Promise.all([
      fechamentosRepository.horasPorMesEStatus(inicio, fim),
      fechamentosRepository.findMany(lista),
    ]);
    const atual = competenciaDe(hoje);
    return lista.map((competencia) => {
      const doMes = linhas.filter((linha) => linha.competencia === competencia);
      const porStatus = Object.fromEntries(
        ["PENDENTE", "APROVADO", "FATURADO"].map((status) => {
          const linha = doMes.find((item) => item.status === status);
          return [status, { quantidade: linha?.quantidade ?? 0, horas: linha?.horas ?? 0 }];
        }),
      );
      const registro = registros.find((item) => item.competencia === competencia) ?? null;
      return {
        competencia,
        terminado: competencia < atual,
        fechado: Boolean(registro && !registro.reabertoEm),
        registro,
        porStatus,
      };
    });
  },

  async fechar(competencia, usuario, hoje = todayFinanceDate()) {
    if (competencia >= competenciaDe(hoje))
      throw new ErroHttp(
        409,
        `${mesBr(competencia)} ainda não terminou. Feche o mês depois do último dia.`,
      );
    const { inicio, fim } = limitesDoMes(competencia);
    const resultado = await fechamentosRepository.fechar(competencia, inicio, fim, usuario.id);
    if (resultado.jaFechado) throw new ErroHttp(409, `${mesBr(competencia)} já está fechado.`);
    if (resultado.pendentes)
      throw new ErroHttp(
        409,
        `Ainda há ${resultado.pendentes} ${resultado.pendentes === 1 ? "apontamento pendente" : "apontamentos pendentes"} em ${mesBr(competencia)}. Aprove ou corrija em Aprovação de horas antes de fechar.`,
      );
    return resultado.registro;
  },

  async reabrir(competencia, usuario) {
    const { count } = await fechamentosRepository.reabrir(competencia, usuario.id);
    if (!count) throw new ErroHttp(409, `${mesBr(competencia)} não está fechado.`);
  },
};
