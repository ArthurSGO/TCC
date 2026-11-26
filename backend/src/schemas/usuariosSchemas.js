/**
 * [SCHEMA][VALIDACAO] Usuários do sistema (tela de administração): login, e-mail, perfil e vínculo
 * com o cadastro de colaborador.
 */

import { z } from "zod";
import { statusSchema } from "./comunsSchemas.js";

export const perfilSchema = z.enum(["ADMINISTRADOR", "GESTOR", "FINANCEIRO", "COLABORADOR"], {
  message: "Perfil deve ser Administrador, Financeiro, Gestor ou Colaborador.",
});

const nomeUsuarioSchema = z
  .string({ message: "Informe o usuário." })
  .trim()
  .min(3, "O usuário precisa ter ao menos 3 caracteres.")
  .max(50, "O usuário pode ter até 50 caracteres.")
  .regex(/^[a-zA-Z0-9._-]+$/, "Use só letras sem acento, números, ponto, hífen e sublinhado.");

const emailSchema = z
  .string({ message: "Informe o e-mail." })
  .trim()
  .max(254, "Informe um e-mail válido.")
  .email("Informe um e-mail válido.")
  .transform((value) => value.toLowerCase());

const colaboradorIdSchema = z.coerce.number().int().positive().nullable().optional();

export const usuarioCreateSchema = z.object({
  nomeUsuario: nomeUsuarioSchema,
  email: emailSchema,
  perfil: perfilSchema,
  colaboradorId: colaboradorIdSchema,
});

export const usuarioUpdateSchema = z
  .object({
    nomeUsuario: nomeUsuarioSchema,
    email: emailSchema,
    perfil: perfilSchema,
    colaboradorId: colaboradorIdSchema,
    status: statusSchema,
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Informe ao menos um campo para atualizar.");
