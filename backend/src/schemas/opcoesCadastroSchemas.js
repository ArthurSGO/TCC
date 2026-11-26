/**
 * Validação das opções das listas dos formulários (tela Listas de cadastro).
 */

import { z } from "zod";
import { TIPOS_OPCAO } from "../utils/catalogoCadastro.js";

const nome = z
  .string({ message: "Informe o nome." })
  .trim()
  .min(1, "Informe o nome.")
  .max(80, "Use no máximo 80 caracteres.");

export const opcaoCreateSchema = z.object({
  tipo: z.enum(TIPOS_OPCAO, { message: "Lista inválida." }),
  nome,
});

export const opcaoUpdateSchema = z
  .object({ nome: nome.optional(), ativo: z.boolean().optional() })
  .strict()
  .refine((dados) => Object.keys(dados).length > 0, "Informe ao menos um campo para atualizar.");

export const opcaoMoverSchema = z.object({
  direcao: z.enum(["SUBIR", "DESCER"], { message: "Direção inválida." }),
});
