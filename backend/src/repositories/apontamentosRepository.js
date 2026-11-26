/**
 * Consultas e gravações de apontamentos de horas.
 */

import prisma from "../config/prisma.js";
import { ErroHttp } from "../utils/ErroHttp.js";
import { conflitoCusto } from "../utils/conflitoCusto.js";

export const apontamentosRepository = {
  // Trava colaborador e projeto do apontamento até o fim da transação.
  async lockReferences({ colaboradorId, projetoId }, db = prisma) {
    // A inativação precisa esperar o lançamento terminar (ou vice-versa).
    // Sempre bloquear pessoa antes de projeto para manter a ordem consistente.
    if (colaboradorId)
      await db.$queryRaw`SELECT id FROM colaboradores WHERE id = ${colaboradorId} FOR SHARE`;
    if (projetoId) await db.$queryRaw`SELECT id FROM projetos WHERE id = ${projetoId} FOR SHARE`;
  },
  // Transação Serializable: dois lançamentos simultâneos não conseguem, juntos, passar
  // de 24 h no dia.
  async transaction(operation) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        // A leitura da soma e a escrita precisam compartilhar o mesmo snapshot.
        // Serializable protege inclusive o primeiro lançamento de um dia vazio.
        return await prisma.$transaction(operation, { isolationLevel: "Serializable" });
      } catch (error) {
        const conflict = conflitoCusto(error);
        if (conflict) throw conflict;
        if (
          error.code !== "P2034" &&
          !(error.code === "P2010" && ["40001", "40P01"].includes(error.meta?.code))
        )
          throw error;
        if (attempt === 2)
          throw new ErroHttp(
            409,
            "Os apontamentos foram alterados em outra operação. Atualize e tente novamente.",
          );
      }
    }
  },

  // Condições da listagem (busca, colaborador, projeto, status e período), também usadas na
  // aprovação em lote pelo filtro.
  filtroWhere({ busca, colaboradorId, projetoId, dataInicio, dataFim, status } = {}) {
    return {
      ...(busca ? { descricao: { contains: busca, mode: "insensitive" } } : {}),
      ...(colaboradorId ? { colaboradorId } : {}),
      ...(projetoId ? { projetoId } : {}),
      ...(status ? { status } : {}),
      ...(dataInicio || dataFim
        ? {
            data: {
              ...(dataInicio ? { gte: dataInicio } : {}),
              ...(dataFim ? { lte: dataFim } : {}),
            },
          }
        : {}),
    };
  },

  // Aprovação em lote: trava as linhas que ainda estão Pendentes, muda todas
  // para Aprovado e grava uma linha de histórico por apontamento (montada pelo service). O que já
  // não estava Pendente (aprovado por outra pessoa, excluído) fica de fora.
  async aprovarPendentes(where, { limite, historico }) {
    return this.transaction(async (db) => {
      const registros = await db.apontamentoHora.findMany({
        where: { ...where, status: "PENDENTE" },
        include: {
          colaborador: { select: { nomeCompleto: true } },
          projeto: { select: { nome: true } },
          tarefa: { select: { titulo: true } },
        },
        orderBy: { id: "asc" },
        take: limite + 1,
      });
      if (registros.length > limite) return { excedeu: true, aprovados: [] };
      if (!registros.length) return { excedeu: false, aprovados: [] };
      const ids = registros.map((registro) => registro.id);
      await db.apontamentoHora.updateMany({
        where: { id: { in: ids }, status: "PENDENTE" },
        data: { status: "APROVADO" },
      });
      await db.historicoApontamento.createMany({ data: registros.map(historico) });
      return {
        excedeu: false,
        aprovados: registros.map(({ id, colaboradorId, horas }) => ({ id, colaboradorId, horas })),
      };
    });
  },

  // Lista com busca na descrição e filtros de colaborador, projeto, status e período.
  // Com "pagina", devolve { itens, total, pagina, porPagina } com só aquela página (a tela usa
  // assim; com centenas de milhares de horas, a lista inteira não cabe numa resposta).
  async findAll({
    busca,
    colaboradorId,
    projetoId,
    dataInicio,
    dataFim,
    status,
    pagina,
    porPagina = 20,
  } = {}) {
    const where = this.filtroWhere({
      busca,
      colaboradorId,
      projetoId,
      dataInicio,
      dataFim,
      status,
    });
    const consulta = {
      where,
      include: {
        colaborador: { select: { nomeCompleto: true, cargo: true } },
        projeto: { select: { nome: true } },
        tarefa: { select: { titulo: true } },
      },
      orderBy: [{ data: "desc" }, { id: "desc" }],
    };
    if (!pagina) return prisma.apontamentoHora.findMany(consulta);
    const [total, itens] = await prisma.$transaction([
      prisma.apontamentoHora.count({ where }),
      prisma.apontamentoHora.findMany({
        ...consulta,
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);
    return { itens, total, pagina, porPagina };
  },

  findById(id, db = prisma) {
    return db.apontamentoHora.findUnique({
      where: { id },
      include: {
        colaborador: { select: { nomeCompleto: true } },
        projeto: { select: { nome: true } },
        tarefa: { select: { titulo: true } },
      },
    });
  },

  // Soma as horas do colaborador no dia (sem o próprio apontamento, na edição) para a regra
  // das 24 h.
  async sumHorasNoDia(colaboradorId, data, excetoId, db = prisma) {
    const result = await db.apontamentoHora.aggregate({
      _sum: { horas: true },
      where: { colaboradorId, data, ...(excetoId ? { id: { not: excetoId } } : {}) },
    });
    return Number(result._sum.horas ?? 0);
  },

  create(data, db = prisma) {
    return db.apontamentoHora.create({ data });
  },

  update(id, data, db = prisma) {
    return db.apontamentoHora.update({
      where: { id },
      data,
      include: {
        colaborador: { select: { nomeCompleto: true } },
        projeto: { select: { nome: true } },
        tarefa: { select: { titulo: true } },
      },
    });
  },

  delete(id, db = prisma) {
    return db.apontamentoHora.delete({ where: { id } });
  },

  // Registra uma modificação ou exclusão no histórico de apontamentos.
  createHistory(data, db) {
    if (!db?.historicoApontamento) return null;
    return db.historicoApontamento.create({ data });
  },

  // Lista o histórico de apontamentos modificados e excluídos com filtros. Com "pagina",
  // devolve { itens, total, pagina, porPagina }, como o findAll.
  async findHistory(
    { situacao, busca, colaboradorId, projetoId, dataInicio, dataFim, pagina, porPagina = 20 } = {},
    db = prisma,
  ) {
    const consulta = {
      where: {
        ...(situacao ? { situacao } : {}),
        ...(colaboradorId ? { colaboradorId } : {}),
        ...(projetoId ? { projetoId } : {}),
        ...(dataInicio || dataFim
          ? {
              data: {
                ...(dataInicio ? { gte: dataInicio } : {}),
                ...(dataFim ? { lte: dataFim } : {}),
              },
            }
          : {}),
        ...(busca
          ? {
              OR: [
                { colaboradorNome: { contains: busca, mode: "insensitive" } },
                { projetoNome: { contains: busca, mode: "insensitive" } },
                { tarefaTitulo: { contains: busca, mode: "insensitive" } },
                { descricao: { contains: busca, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        usuario: { select: { nomeUsuario: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    };
    if (!pagina) return db.historicoApontamento.findMany(consulta);
    const [total, itens] = await Promise.all([
      db.historicoApontamento.count({ where: consulta.where }),
      db.historicoApontamento.findMany({
        ...consulta,
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
    ]);
    return { itens, total, pagina, porPagina };
  },
};
