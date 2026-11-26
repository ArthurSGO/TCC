/**
 * [CONTROLLER] Usuários: /api/usuarios (só ADMINISTRADOR). Valida com schemas/usuariosSchemas.js e
 * chama o usuariosService.
 */

import { usuarioCreateSchema, usuarioUpdateSchema } from "../../schemas/usuariosSchemas.js";
import { usuariosService } from "../../services/usuariosService.js";
import { lerId } from "../../utils/lerId.js";
import { env } from "../../config/env.js";

export const usuariosController = {
  async index(request, response) {
    response.json(await usuariosService.list());
  },
  // Cria a conta e envia o convite; o link volta na resposta para ser repassado se o e-mail falhar.
  async create(request, response) {
    const dados = usuarioCreateSchema.parse(request.body);
    const resultado = await usuariosService.create(dados, { frontendUrl: env.frontendUrl });
    response.status(201).json(resultado);
  },
  async update(request, response) {
    const id = lerId(request.params.id);
    const dados = usuarioUpdateSchema.parse(request.body);
    response.json(await usuariosService.update(id, dados, request.user));
  },
  async convite(request, response) {
    const id = lerId(request.params.id);
    response.json(await usuariosService.reenviarConvite(id, { frontendUrl: env.frontendUrl }));
  },
};
