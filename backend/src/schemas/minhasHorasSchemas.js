/**
 * [SCHEMA][VALIDACAO] "Minhas horas": o colaborador logado lança e consulta só as próprias horas.
 * Colaborador e status não vêm do corpo: o colaborador é o da conta e o status é sempre Pendente.
 */

import { z } from "zod";
import { apontamentoCreateSchema } from "./apontamentosSchemas.js";

const camposLancamento = apontamentoCreateSchema.omit({ colaboradorId: true, status: true });

export const minhaHoraCreateSchema = camposLancamento.strict();

export const minhaHoraUpdateSchema = camposLancamento
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, "Informe ao menos um campo para atualizar.");

export const minhasHorasQuerySchema = z.object({
  status: z.enum(["PENDENTE", "APROVADO", "FATURADO"]).optional(),
  projetoId: z.coerce.number().int().positive().optional(),
  dataInicio: z.coerce.date().optional(),
  dataFim: z.coerce.date().optional(),
  busca: z.string().trim().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});
