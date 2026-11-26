/**
 * [SCHEMA][VALIDACAO] Fechamento do mês: competência no formato AAAA-MM e quantos meses listar.
 */

import { z } from "zod";

export const competenciaSchema = z
  .string({ message: "Informe o mês." })
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido. Use AAAA-MM, como 2026-10.");

export const fechamentosQuerySchema = z.object({
  meses: z.coerce.number().int().min(1).max(36).default(12),
});
