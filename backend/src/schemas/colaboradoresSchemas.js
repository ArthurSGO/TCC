/**
 * Validação dos dados de colaborador: nome (ao menos 3 letras, sem números),
 * e-mail, cargo, departamento e status. Cargo e departamento precisam estar nas listas
 * de cadastro (tela Listas de cadastro).
 */

import { z } from "zod";
import {
  MENSAGEM_NOME_SOBRENOME,
  optionalStatusSchema,
  paginationQuerySchema,
  temNomeESobrenome,
} from "./comunsSchemas.js";
import { opcaoSchema } from "../utils/catalogoCadastro.js";

export const colaboradorQuerySchema = paginationQuerySchema;

export const colaboradorCreateSchema = z.object({
  nomeCompleto: z
    .string()
    .trim()
    .min(3, "Nome completo deve ter ao menos 3 caracteres.")
    .refine((nome) => !/\p{N}/u.test(nome), "Nome não pode conter números.")
    .refine(temNomeESobrenome, MENSAGEM_NOME_SOBRENOME),
  email: z.email("E-mail inválido.").trim().toLowerCase(),
  cargo: opcaoSchema("CARGO", "Selecione um cargo válido."),
  departamento: opcaoSchema("DEPARTAMENTO", "Selecione um departamento válido."),
  status: optionalStatusSchema,
});

export const colaboradorUpdateSchema = colaboradorCreateSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Informe ao menos um campo para atualizar.");
