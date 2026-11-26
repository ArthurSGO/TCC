/**
 * [REPOSITORY][BANCO] Gestão de usuários pelo administrador. Nunca devolve senha nem token.
 */

import prisma from "../config/prisma.js";

const campos = {
  id: true,
  nomeUsuario: true,
  email: true,
  perfil: true,
  status: true,
  colaboradorId: true,
  colaborador: { select: { id: true, nomeCompleto: true, status: true } },
  createdAt: true,
  updatedAt: true,
};

export const usuariosAdminRepository = {
  findAll() {
    return prisma.usuario.findMany({ select: campos, orderBy: { nomeUsuario: "asc" } });
  },
  findById(id) {
    return prisma.usuario.findUnique({ where: { id }, select: campos });
  },
  // Procura outra conta com o mesmo login, e-mail ou colaborador.
  findConflito({ nomeUsuario, email, colaboradorId }, excetoId) {
    const ou = [];
    if (nomeUsuario) ou.push({ nomeUsuario: { equals: nomeUsuario, mode: "insensitive" } });
    if (email) ou.push({ email: { equals: email, mode: "insensitive" } });
    if (colaboradorId) ou.push({ colaboradorId });
    if (!ou.length) return null;
    return prisma.usuario.findFirst({
      where: { OR: ou, ...(excetoId ? { NOT: { id: excetoId } } : {}) },
      select: { nomeUsuario: true, email: true, colaboradorId: true },
    });
  },
  findColaborador(id) {
    return prisma.colaborador.findUnique({ where: { id }, select: { id: true, status: true } });
  },
  countAdministradoresAtivos(excetoId) {
    return prisma.usuario.count({
      where: { perfil: "ADMINISTRADOR", status: "ATIVO", NOT: { id: excetoId } },
    });
  },
  create(data) {
    return prisma.usuario.create({ data, select: campos });
  },
  update(id, data) {
    return prisma.usuario.update({ where: { id }, data, select: campos });
  },
};
