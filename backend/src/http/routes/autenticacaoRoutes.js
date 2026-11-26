/**
 * Rotas públicas de autenticação: login, esqueci minha senha, validação do link e
 * redefinição da senha, cada uma com seu limite de tentativas; e, com login, /me e /logout.
 */

import { Router } from "express";
import { env } from "../../config/env.js";
import { autenticar } from "../middlewares/autenticar.js";
import { limiteAutenticacao } from "../middlewares/limiteAutenticacao.js";
import { autenticacaoController } from "../controllers/autenticacaoController.js";

export const autenticacaoRoutes = Router();

autenticacaoRoutes.post(
  "/login",
  limiteAutenticacao("login", env.authLoginLimit, "login"),
  autenticacaoController.login,
);
autenticacaoRoutes.post(
  "/esqueci-senha",
  limiteAutenticacao("forgot", env.authForgotLimit, "email"),
  autenticacaoController.esqueciSenha,
);
// O token vai no corpo, não na URL, para não aparecer em registros de acesso.
autenticacaoRoutes.post(
  "/redefinir-senha/validar",
  limiteAutenticacao("reset-check", env.authResetLimit, "token"),
  autenticacaoController.validarLink,
);
// O link chega por e-mail, pelo convite da tela Usuários ou por `pnpm run senha:link <usuário>`.
autenticacaoRoutes.post(
  "/redefinir-senha",
  limiteAutenticacao("reset", env.authResetLimit, "token"),
  autenticacaoController.redefinirSenha,
);
autenticacaoRoutes.get("/me", autenticar, autenticacaoController.me);
autenticacaoRoutes.post("/logout", autenticar, autenticacaoController.logout);
