/**
 * [SCHEMA][VALIDACAO] Corpos das rotas públicas de autenticação: login, esqueci minha senha,
 * validação do link e redefinição da senha.
 */

import { z } from "zod";
import { novaSenhaSchema } from "./senhaSchemas.js";

// Usuário (ou e-mail) e senha obrigatórios.
export const loginSchema = z.object({
  login: z.string().trim().min(1).max(254),
  senha: z.string().min(1).max(256),
});

export const esqueciSenhaSchema = z.object({
  email: z
    .string({ message: "Informe o e-mail." })
    .trim()
    .min(1, "Informe o e-mail.")
    .max(254, "Informe um e-mail válido.")
    .email("Informe um e-mail válido."),
});

const tokenLinkSchema = z
  .string({ message: "Link inválido." })
  .trim()
  .min(20, "Link inválido.")
  .max(200, "Link inválido.");

export const validarLinkSchema = z.object({ token: tokenLinkSchema });

// A nova senha passa pelas regras de senha forte (schemas/senhaSchemas.js).
export const redefinirSenhaSchema = z.object({
  token: tokenLinkSchema,
  novaSenha: novaSenhaSchema,
});
