/**
 * [CONTROLLER] /api/fechamentos: resumo dos meses, fechar e reabrir.
 */

import { competenciaSchema, fechamentosQuerySchema } from "../../schemas/fechamentosSchemas.js";
import { fechamentosService } from "../../services/fechamentosService.js";

export const fechamentosController = {
  async index(request, response) {
    response.json(await fechamentosService.resumo(fechamentosQuerySchema.parse(request.query)));
  },
  async fechar(request, response) {
    const competencia = competenciaSchema.parse(request.params.competencia);
    response.status(201).json(await fechamentosService.fechar(competencia, request.user));
  },
  async reabrir(request, response) {
    const competencia = competenciaSchema.parse(request.params.competencia);
    await fechamentosService.reabrir(competencia, request.user);
    response.status(204).end();
  },
};
