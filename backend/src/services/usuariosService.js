/**
 * [SERVICE][SEGURANCA] Usuários do sistema, administrados pelo perfil ADMINISTRADOR: cria a conta
 * com convite por e-mail (a pessoa cria a própria senha) e muda perfil, vínculo e status.
 * Regras: o perfil COLABORADOR exige um colaborador ativo e livre; ninguém tira o próprio acesso de
 * administrador; sempre sobra ao menos um administrador ativo.
 */

import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { usuariosAdminRepository } from "../repositories/usuariosAdminRepository.js";
import { senhaService } from "./senhaService.js";
import { ErroHttp } from "../utils/ErroHttp.js";

async function conferirConflitos(dados, excetoId) {
  const conflito = await usuariosAdminRepository.findConflito(dados, excetoId);
  if (!conflito) return;
  if (dados.nomeUsuario && conflito.nomeUsuario.toLowerCase() === dados.nomeUsuario.toLowerCase())
    throw new ErroHttp(409, "Já existe uma conta com este usuário.");
  if (dados.email && conflito.email.toLowerCase() === dados.email.toLowerCase())
    throw new ErroHttp(409, "Já existe uma conta com este e-mail.");
  throw new ErroHttp(409, "Este colaborador já está vinculado a outra conta.");
}

async function conferirVinculo(perfil, colaboradorId) {
  if (perfil === "COLABORADOR" && !colaboradorId)
    throw new ErroHttp(
      400,
      "Escolha o colaborador desta conta: o perfil Colaborador lança as próprias horas.",
    );
  if (!colaboradorId) return;
  const colaborador = await usuariosAdminRepository.findColaborador(colaboradorId);
  if (!colaborador) throw new ErroHttp(404, "Colaborador não encontrado.");
  if (colaborador.status !== "ATIVO") throw new ErroHttp(409, "Escolha um colaborador ativo.");
}

export const usuariosService = {
  list() {
    return usuariosAdminRepository.findAll();
  },

  async create(dados, { frontendUrl }) {
    const colaboradorId = dados.colaboradorId ?? null;
    await conferirVinculo(dados.perfil, colaboradorId);
    await conferirConflitos({ ...dados, colaboradorId });
    // A senha inicial é aleatória e ninguém a conhece: a pessoa cria a dela pelo convite.
    const senhaHash = await bcrypt.hash(crypto.randomBytes(32).toString("base64url"), 10);
    const usuario = await usuariosAdminRepository.create({ ...dados, colaboradorId, senhaHash });
    const convite = await senhaService.convidar(usuario, { frontendUrl });
    return { usuario, convite };
  },

  async update(id, dados, atual) {
    const anterior = await usuariosAdminRepository.findById(id);
    if (!anterior) throw new ErroHttp(404, "Usuário não encontrado.");
    const perfil = dados.perfil ?? anterior.perfil;
    const status = dados.status ?? anterior.status;
    const colaboradorId =
      dados.colaboradorId === undefined ? anterior.colaboradorId : dados.colaboradorId;
    const perdeAdmin =
      anterior.perfil === "ADMINISTRADOR" &&
      anterior.status === "ATIVO" &&
      (perfil !== "ADMINISTRADOR" || status !== "ATIVO");
    if (perdeAdmin && id === atual.id)
      throw new ErroHttp(409, "Você não pode tirar o próprio acesso de administrador.");
    if (perdeAdmin && (await usuariosAdminRepository.countAdministradoresAtivos(id)) === 0)
      throw new ErroHttp(409, "O sistema precisa de ao menos um administrador ativo.");
    if (dados.perfil !== undefined || dados.colaboradorId !== undefined)
      await conferirVinculo(perfil, colaboradorId);
    await conferirConflitos(
      { nomeUsuario: dados.nomeUsuario, email: dados.email, colaboradorId: dados.colaboradorId },
      id,
    );
    return usuariosAdminRepository.update(id, { ...dados, colaboradorId });
  },

  async reenviarConvite(id, { frontendUrl }) {
    const usuario = await usuariosAdminRepository.findById(id);
    if (!usuario) throw new ErroHttp(404, "Usuário não encontrado.");
    if (usuario.status !== "ATIVO")
      throw new ErroHttp(409, "Reative a conta antes de enviar um novo link.");
    return senhaService.convidar(usuario, { frontendUrl });
  },
};
