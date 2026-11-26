/**
 * [SERVICE][SEGURANCA] Login e logout: confere a senha com bcrypt, cria a sessão no banco e assina
 * o JWT com o id da sessão (jti). O logout revoga a sessão, e o token deixa de valer antes de vencer.
 */

import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { usuariosRepository } from "../repositories/usuariosRepository.js";
import { sessoesRepository } from "../repositories/sessoesRepository.js";
import { ErroHttp } from "../utils/ErroHttp.js";

// [SEGURANCA] Hash fictício: quando o usuário não existe, a senha é comparada mesmo assim, para o
// tempo de resposta não revelar quais usuários existem.
const dummyHash = bcrypt.hashSync("credencial-ficticia-para-comparacao", 10);

// Mensagem única para usuário inexistente, senha errada ou conta inativa.
const credenciaisInvalidas = () => new ErroHttp(401, "Usuário ou senha inválidos.");

// Dados da conta que o front guarda na sessão.
export const usuarioDaSessao = (user) => ({
  id: user.id,
  nomeUsuario: user.nomeUsuario,
  email: user.email,
  perfil: user.perfil,
  colaboradorId: user.colaboradorId ?? null,
});

export const autenticacaoService = {
  async entrar({ login, senha }) {
    const user = await usuariosRepository.findByLogin(login);
    const valid = await bcrypt.compare(senha, user?.senhaHash ?? dummyHash);
    if (!user || !valid || user.status !== "ATIVO") throw credenciaisInvalidas();
    if (!env.jwtSecret)
      throw new ErroHttp(503, "Autenticação indisponível. Configure JWT_SECRET no servidor.");
    const id = randomUUID();
    const token = jwt.sign({}, env.jwtSecret, {
      algorithm: "HS256",
      jwtid: id,
      subject: String(user.id),
      expiresIn: env.jwtExpiration,
    });
    const session = await sessoesRepository.create(user, {
      id,
      expiraEm: new Date(jwt.decode(token).exp * 1000),
    });
    // A conta mudou (senha trocada ou inativada) entre a leitura e a criação da sessão.
    if (!session) throw credenciaisInvalidas();
    return { token, user: usuarioDaSessao(user) };
  },

  sair(sessionId, userId) {
    return sessoesRepository.revoke(sessionId, userId);
  },
};
