/**
 * Validação dos apontamentos de horas: horas maiores que zero com até duas
 * casas, descrição com ao menos 3 caracteres, status e filtros da listagem. As regras que dependem
 * do banco (24 h por dia, equipe, faturamento) ficam em services/apontamentosService.js.
 */

import { z } from "zod";
import { paginationQuerySchema } from "./comunsSchemas.js";
// Pendente, Aprovado ou Faturado.
const statusApontamentoSchema = z.enum(["PENDENTE", "APROVADO", "FATURADO"]);
export const LIMITE_POR_PAGINA_APONTAMENTOS = 100;
// Com "pagina", a listagem devolve só aquela página e o total; sem ela, a lista inteira.
export const apontamentoQuerySchema = paginationQuerySchema.extend({
  status: statusApontamentoSchema.optional(),
  colaboradorId: z.coerce.number().int().positive().optional(),
  projetoId: z.coerce.number().int().positive().optional(),
  dataInicio: z.coerce.date().optional(),
  dataFim: z.coerce.date().optional(),
  pagina: z.coerce.number().int().min(1).optional(),
  porPagina: z.coerce.number().int().min(1).max(LIMITE_POR_PAGINA_APONTAMENTOS).optional(),
});
export const apontamentoCreateSchema = z.object({
  colaboradorId: z.coerce.number().int().positive(),
  projetoId: z.coerce.number().int().positive(),
  tarefaId: z.coerce.number().int().positive().nullable().optional(),
  data: z.coerce.date({ errorMap: () => ({ message: "Data inválida." }) }),
  horas: z.coerce
    .number()
    .finite()
    .positive("As horas devem ser maiores que zero.")
    .max(999.99)
    .refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7,
      "Informe até duas casas decimais.",
    ),
  status: z.enum(["PENDENTE", "APROVADO", "FATURADO"]).default("PENDENTE"),
  descricao: z.string().trim().min(3, "Descrição muito curta."),
});
export const apontamentoUpdateSchema = apontamentoCreateSchema
  .partial()
  .extend({ status: statusApontamentoSchema.optional() })
  .refine((data) => Object.keys(data).length > 0, "Informe ao menos um campo para atualizar.");

// Com "pagina", o histórico devolve só aquela página e o total, como a listagem de apontamentos.
export const historicoApontamentoQuerySchema = paginationQuerySchema.extend({
  pagina: z.coerce.number().int().min(1).optional(),
  porPagina: z.coerce.number().int().min(1).max(LIMITE_POR_PAGINA_APONTAMENTOS).optional(),
  situacao: z.enum(["MODIFICADO", "EXCLUIDO"]).optional(),
  colaboradorId: z.coerce.number().int().positive().optional(),
  projetoId: z.coerce.number().int().positive().optional(),
  dataInicio: z.coerce.date().optional(),
  dataFim: z.coerce.date().optional(),
});

// Aprovação em lote: ou a lista de ids marcados na tela, ou o filtro da lista (aprova
// todas as horas pendentes que ele encontra). Os dois juntos ou nenhum é erro.
export const LIMITE_APROVACAO_LOTE = 5000;
export const aprovacaoLoteSchema = z
  .object({
    ids: z
      .array(z.coerce.number().int().positive())
      .min(1, "Marque ao menos um apontamento.")
      .max(LIMITE_APROVACAO_LOTE)
      .transform((ids) => [...new Set(ids)])
      .optional(),
    filtro: z
      .object({
        busca: z.string().trim().optional(),
        colaboradorId: z.coerce.number().int().positive().optional(),
        projetoId: z.coerce.number().int().positive().optional(),
        dataInicio: z.coerce.date().optional(),
        dataFim: z.coerce.date().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (corpo) => Boolean(corpo.ids) !== Boolean(corpo.filtro),
    "Envie os apontamentos marcados ou o filtro, não os dois.",
  );
