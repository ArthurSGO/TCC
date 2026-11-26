/**
 * Opções das listas dos formulários (tabela opcoes_cadastro) e a contagem de quantos cadastros
 * usam cada uma.
 */

import prisma from "../config/prisma.js";

// Onde cada tipo de opção é gravado pelo nome.
const USOS = {
  CARGO: [["colaborador", "cargo"]],
  DEPARTAMENTO: [["colaborador", "departamento"]],
  NIVEL: [
    ["itemTabelaRemuneracao", "nivel"],
    ["configuracaoFinanceira", "nivelAplicado"],
  ],
  PAPEL: [
    ["projetoColaborador", "papel"],
    ["bonificacaoPapel", "papel"],
  ],
};

export const opcoesCadastroRepository = {
  findAll(db = prisma) {
    return db.opcaoCadastro.findMany({
      orderBy: [{ tipo: "asc" }, { ordem: "asc" }, { id: "asc" }],
    });
  },

  findById(id, db = prisma) {
    return db.opcaoCadastro.findUnique({ where: { id } });
  },

  // Mesmo nome no mesmo tipo, sem diferenciar maiúsculas.
  findMesmoNome(tipo, nome, excetoId, db = prisma) {
    return db.opcaoCadastro.findFirst({
      where: {
        tipo,
        nome: { equals: nome, mode: "insensitive" },
        ...(excetoId ? { id: { not: excetoId } } : {}),
      },
    });
  },

  // Quantos registros usam cada nome: { CARGO: Map(nome -> total), ... }.
  async usos(db = prisma) {
    const resultado = {};
    for (const [tipo, lugares] of Object.entries(USOS)) {
      const totais = new Map();
      for (const [modelo, campo] of lugares) {
        const grupos = await db[modelo].groupBy({ by: [campo], _count: { _all: true } });
        for (const grupo of grupos)
          totais.set(grupo[campo], (totais.get(grupo[campo]) ?? 0) + grupo._count._all);
      }
      resultado[tipo] = totais;
    }
    return resultado;
  },

  async usosDe(tipo, nome, db = prisma) {
    let total = 0;
    for (const [modelo, campo] of USOS[tipo])
      total += await db[modelo].count({ where: { [campo]: nome } });
    return total;
  },

  async create({ tipo, nome }, db = prisma) {
    const ultima = await db.opcaoCadastro.aggregate({ where: { tipo }, _max: { ordem: true } });
    return db.opcaoCadastro.create({
      data: { tipo, nome, ordem: (ultima._max.ordem ?? 0) + 1 },
    });
  },

  update(id, data, db = prisma) {
    return db.opcaoCadastro.update({ where: { id }, data });
  },

  delete(id, db = prisma) {
    return db.opcaoCadastro.delete({ where: { id } });
  },

  // Troca a posição com a vizinha de cima ou de baixo, numa transação.
  mover(opcao, direcao) {
    return prisma.$transaction(async (tx) => {
      const vizinha = await tx.opcaoCadastro.findFirst({
        where: {
          tipo: opcao.tipo,
          ordem: direcao === "SUBIR" ? { lt: opcao.ordem } : { gt: opcao.ordem },
        },
        orderBy: { ordem: direcao === "SUBIR" ? "desc" : "asc" },
      });
      if (!vizinha) return false;
      await tx.opcaoCadastro.update({ where: { id: opcao.id }, data: { ordem: vizinha.ordem } });
      await tx.opcaoCadastro.update({ where: { id: vizinha.id }, data: { ordem: opcao.ordem } });
      return true;
    });
  },

  // Banco sem nenhuma opção (ex.: depois de limpar tudo): grava as listas iniciais.
  async preencherSeVazio(listas, db = prisma) {
    if (await db.opcaoCadastro.count()) return false;
    await db.opcaoCadastro.createMany({
      data: Object.entries(listas).flatMap(([tipo, nomes]) =>
        nomes.map((nome, indice) => ({ tipo, nome, ordem: indice + 1 })),
      ),
      skipDuplicates: true,
    });
    return true;
  },

  // Acrescenta, no fim de cada lista, os nomes já usados nos cadastros que não estão nela.
  async incluirUsados(usos, db = prisma) {
    const existentes = await db.opcaoCadastro.findMany({
      select: { tipo: true, nome: true, ordem: true },
    });
    const novos = [];
    for (const [tipo, totais] of Object.entries(usos)) {
      const doTipo = existentes.filter((opcao) => opcao.tipo === tipo);
      const nomes = new Set(doTipo.map((opcao) => opcao.nome));
      let ordem = Math.max(0, ...doTipo.map((opcao) => opcao.ordem));
      for (const nome of [...totais.keys()].sort())
        if (nome?.trim() && !nomes.has(nome)) novos.push({ tipo, nome, ordem: ++ordem });
    }
    if (novos.length) await db.opcaoCadastro.createMany({ data: novos, skipDuplicates: true });
    return novos.length;
  },
};
