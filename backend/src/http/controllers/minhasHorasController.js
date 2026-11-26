/**
 * [CONTROLLER] /api/minhas-horas: horas do colaborador da conta logada.
 */

import {
  minhaHoraCreateSchema,
  minhaHoraUpdateSchema,
  minhasHorasQuerySchema,
} from "../../schemas/minhasHorasSchemas.js";
import { minhasHorasService } from "../../services/minhasHorasService.js";
import { lerId } from "../../utils/lerId.js";

export const minhasHorasController = {
  async index(request, response) {
    const filtros = minhasHorasQuerySchema.parse(request.query);
    response.json(await minhasHorasService.listar(request.user, filtros));
  },
  async projetos(request, response) {
    response.json(await minhasHorasService.projetos(request.user));
  },
  async create(request, response) {
    const dados = minhaHoraCreateSchema.parse(request.body);
    response.status(201).json(await minhasHorasService.criar(request.user, dados));
  },
  async update(request, response) {
    const id = lerId(request.params.id);
    const dados = minhaHoraUpdateSchema.parse(request.body);
    response.json(await minhasHorasService.atualizar(request.user, id, dados));
  },
  async remove(request, response) {
    await minhasHorasService.remover(request.user, lerId(request.params.id));
    response.status(204).end();
  },
};
