/**
 * [CONTROLLER] Rotas de autenticação: lê e valida o corpo, chama o autenticacaoService ou o
 * senhaService e monta a resposta.
 */

import { env } from "../../config/env.js";
import { autenticacaoService } from "../../services/autenticacaoService.js";
import { senhaService, MENSAGEM_SOLICITACAO } from "../../services/senhaService.js";
import {
  esqueciSenhaSchema,
  loginSchema,
  redefinirSenhaSchema,
  validarLinkSchema,
} from "../../schemas/autenticacaoSchemas.js";
import { liberarIdentificador } from "../middlewares/limiteAutenticacao.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const autenticacaoController = {
  // Login certo zera as tentativas erradas daquele usuário.
  login: tratarAssincrono(async (request, response) => {
    const sessao = await autenticacaoService.entrar(loginSchema.parse(request.body));
    await liberarIdentificador("login", "login", request.body.login);
    response.json(sessao);
  }),

  // A resposta é sempre a mesma e o envio acontece depois dela, para não revelar quais e-mails
  // estão cadastrados.
  esqueciSenha: tratarAssincrono(async (request, response) => {
    const { email } = esqueciSenhaSchema.parse(request.body);
    response.json({ message: MENSAGEM_SOLICITACAO });
    senhaService
      .solicitarPorEmail(email, { frontendUrl: env.frontendUrl })
      .catch((error) =>
        console.error("Falha ao enviar o e-mail de redefinição de senha:", error.message),
      );
  }),

  // 204 se o link ainda pode ser usado; 400 se já foi usado, expirou ou é desconhecido.
  validarLink: tratarAssincrono(async (request, response) => {
    const { token } = validarLinkSchema.parse(request.body);
    await senhaService.validarLink(token);
    response.status(204).end();
  }),

  redefinirSenha: tratarAssincrono(async (request, response) => {
    const { token, novaSenha } = redefinirSenhaSchema.parse(request.body);
    await senhaService.redefinir(token, novaSenha);
    response.json({ message: "Senha redefinida. Entre com a nova senha." });
  }),

  // Usuário da sessão atual; o front usa para restaurar o login ao recarregar a página.
  me(request, response) {
    const { status: _status, ...user } = request.user;
    response.json({ user });
  },

  logout: tratarAssincrono(async (request, response) => {
    await autenticacaoService.sair(request.sessionId, request.user.id);
    response.status(204).end();
  }),
};
