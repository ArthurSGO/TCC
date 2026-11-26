/**
 * [REPOSITORY][BANCO] Dados de apoio do "Minhas horas": projetos ativos em que o colaborador está
 * (ou esteve) na equipe, com os períodos dele na equipe e as tarefas ativas de cada projeto.
 */

import prisma from "../config/prisma.js";

export const minhasHorasRepository = {
  // A pessoa está na equipe do projeto nessa data (entrou até o dia e não saiu antes dele).
  async participaNaData(colaboradorId, projetoId, data) {
    const periodo = await prisma.projetoColaborador.findFirst({
      where: {
        colaboradorId,
        projetoId,
        dataEntrada: { lte: data },
        OR: [{ dataSaida: null }, { dataSaida: { gte: data } }],
      },
      select: { id: true },
    });
    return Boolean(periodo);
  },
  projetosDaEquipe(colaboradorId) {
    return prisma.projeto.findMany({
      where: { status: "ATIVO", equipe: { some: { colaboradorId } } },
      select: {
        id: true,
        nome: true,
        cliente: { select: { nome: true } },
        equipe: {
          where: { colaboradorId },
          select: { dataEntrada: true, dataSaida: true },
          orderBy: { dataEntrada: "asc" },
        },
        tarefas: {
          where: { statusRegistro: "ATIVO" },
          select: { id: true, titulo: true },
          orderBy: { titulo: "asc" },
        },
      },
      orderBy: { nome: "asc" },
    });
  },
};
