/**
 * Fechamento do mês: resumo das horas por mês e status, e o registro de quem
 * fechou e reabriu cada mês.
 */

import prisma from "../config/prisma.js";
import { ErroHttp } from "../utils/ErroHttp.js";
import { ehConflitoDeTransacao } from "../utils/conflitoTransacao.js";

const autor = { select: { id: true, nomeUsuario: true } };

export const fechamentosRepository = {
  // Meses fechados agora (sem reabertura), como "AAAA-MM".
  async mesesFechados(db = prisma) {
    // Clientes simulados dos testes de unidade não têm a tabela; sem ela, nenhum mês fechado.
    if (!db?.fechamentoMes) return new Set();
    const linhas = await db.fechamentoMes.findMany({
      where: { reabertoEm: null },
      select: { competencia: true },
    });
    return new Set(linhas.map((linha) => linha.competencia));
  },

  findMany(competencias) {
    return prisma.fechamentoMes.findMany({
      where: { competencia: { in: competencias } },
      include: { fechadoPor: autor, reabertoPor: autor },
    });
  },

  // Horas e quantidade de apontamentos por mês e status, entre os dois dias (inclusive).
  horasPorMesEStatus(inicio, fim) {
    return prisma.$queryRaw`
      SELECT to_char(data, 'YYYY-MM') AS competencia, status::text AS status,
             COUNT(*)::int AS quantidade, COALESCE(SUM(horas), 0)::float AS horas
      FROM apontamentos_horas
      WHERE data BETWEEN ${inicio} AND ${fim}
      GROUP BY 1, 2`;
  },

  // Fecha o mês só se não houver horas Pendentes nele. Serializable: um lançamento
  // simultâneo no mesmo mês faz uma das duas operações falhar em vez de passar despercebido.
  async fechar(competencia, inicio, fim, usuarioId) {
    try {
      return await prisma.$transaction(
        async (db) => {
          const atual = await db.fechamentoMes.findUnique({ where: { competencia } });
          if (atual && !atual.reabertoEm) return { jaFechado: true };
          const pendentes = await db.apontamentoHora.count({
            where: { status: "PENDENTE", data: { gte: inicio, lte: fim } },
          });
          if (pendentes) return { pendentes };
          const dados = {
            fechadoEm: new Date(),
            fechadoPorId: usuarioId,
            reabertoEm: null,
            reabertoPorId: null,
          };
          const registro = await db.fechamentoMes.upsert({
            where: { competencia },
            create: { competencia, ...dados },
            update: dados,
            include: { fechadoPor: autor, reabertoPor: autor },
          });
          return { registro };
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      if (ehConflitoDeTransacao(error))
        throw new ErroHttp(
          409,
          "Houve lançamentos neste mês agora há pouco. Tente fechar de novo.",
        );
      throw error;
    }
  },

  reabrir(competencia, usuarioId) {
    return prisma.fechamentoMes.updateMany({
      where: { competencia, reabertoEm: null },
      data: { reabertoEm: new Date(), reabertoPorId: usuarioId },
    });
  },
};
