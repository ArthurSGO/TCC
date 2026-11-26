/**
 * [REPOSITORY][BANCO] Dados dos avisos por e-mail: contas ligadas aos colaboradores, quem deve
 * receber o lembrete semanal e o registro dos lembretes enviados.
 */

import prisma from "../config/prisma.js";

export const avisosRepository = {
  // Contas ativas ligadas a estes colaboradores (quem tem acesso para ver as horas).
  contasDosColaboradores(colaboradorIds) {
    if (!colaboradorIds.length) return [];
    return prisma.usuario.findMany({
      where: { colaboradorId: { in: colaboradorIds }, status: "ATIVO" },
      select: { id: true, nomeUsuario: true, email: true, colaboradorId: true },
    });
  },

  // Colaboradores ativos, com conta ativa e em alguma equipe de projeto ativo durante a semana,
  // com as horas que lançaram nela.
  candidatosLembrete(inicio, fim) {
    return prisma.$queryRaw`
      SELECT c.id AS "colaboradorId", c."nomeCompleto", u.id AS "usuarioId", u."nomeUsuario",
             u.email, COALESCE(SUM(a.horas), 0)::float AS horas
      FROM colaboradores c
      JOIN usuarios u ON u."colaboradorId" = c.id AND u.status = 'ATIVO'
      LEFT JOIN apontamentos_horas a
        ON a."colaboradorId" = c.id AND a.data BETWEEN ${inicio} AND ${fim}
      WHERE c.status = 'ATIVO'
        AND EXISTS (
          SELECT 1 FROM projetos_colaboradores pc
          JOIN projetos p ON p.id = pc."projetoId" AND p.status = 'ATIVO'
          WHERE pc."colaboradorId" = c.id
            AND pc."dataEntrada" <= ${fim}
            AND (pc."dataSaida" IS NULL OR pc."dataSaida" >= ${inicio})
        )
      GROUP BY c.id, u.id
      ORDER BY c."nomeCompleto"`;
  },

  enviosDaSemana(semana) {
    return prisma.lembreteEnvio.findMany({
      where: { semana },
      select: { colaboradorId: true, email: true, horas: true, enviadoEm: true },
    });
  },

  // Reserva o envio antes de mandar o e-mail: se outro processo já reservou este colaborador
  // nesta semana, devolve false e ninguém manda de novo.
  async reservarEnvio(dados) {
    try {
      await prisma.lembreteEnvio.create({ data: dados });
      return true;
    } catch (error) {
      if (error.code === "P2002") return false;
      throw error;
    }
  },

  // E-mail que não saiu: libera a reserva para uma nova tentativa.
  cancelarEnvio(semana, colaboradorId) {
    return prisma.lembreteEnvio.deleteMany({ where: { semana, colaboradorId } });
  },
};
