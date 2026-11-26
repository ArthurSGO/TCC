/**
 * Listas dos formulários: GET /api/opcoes-cadastro para qualquer perfil com acesso aos cadastros;
 * a gestão (/api/opcoes-cadastro/gestao e alterações) só para o Administrador.
 */

import {
  opcaoCreateSchema,
  opcaoMoverSchema,
  opcaoUpdateSchema,
} from "../../schemas/opcoesCadastroSchemas.js";
import { opcoesCadastroService } from "../../services/opcoesCadastroService.js";
import { lerId } from "../../utils/lerId.js";

export const opcoesCadastroController = {
  async listasAtivas(request, response) {
    response.json(await opcoesCadastroService.listasAtivas());
  },
  async gestao(request, response) {
    response.json(await opcoesCadastroService.listarParaGestao());
  },
  async criar(request, response) {
    response
      .status(201)
      .json(await opcoesCadastroService.criar(opcaoCreateSchema.parse(request.body)));
  },
  async atualizar(request, response) {
    const id = lerId(request.params.id);
    response.json(await opcoesCadastroService.atualizar(id, opcaoUpdateSchema.parse(request.body)));
  },
  async mover(request, response) {
    const id = lerId(request.params.id);
    const { direcao } = opcaoMoverSchema.parse(request.body);
    await opcoesCadastroService.mover(id, direcao);
    response.status(204).end();
  },
  async excluir(request, response) {
    await opcoesCadastroService.excluir(lerId(request.params.id));
    response.status(204).end();
  },
};
