/**
 * [ROTA] /api/colaboradores: cadastro de colaboradores e as vigências da configuração financeira
 * (valor/hora) de cada um.
 */

import { Router } from "express";
import { colaboradoresController } from "../controllers/colaboradoresController.js";
import { configuracoesFinanceirasController } from "../controllers/configuracoesFinanceirasController.js";
import { permitirPerfis, PERFIS_SALARIOS } from "../middlewares/permitirPerfis.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const colaboradoresRoutes = Router();

// [ROTA] Listagem; as rotas de /:id/configuracoes-financeiras vêm antes das de /:id.
colaboradoresRoutes.get("/", tratarAssincrono(colaboradoresController.index));
colaboradoresRoutes.get(
  "/:id/configuracoes-financeiras",
  permitirPerfis(...PERFIS_SALARIOS),
  tratarAssincrono(configuracoesFinanceirasController.index),
);
colaboradoresRoutes.post(
  "/:id/configuracoes-financeiras",
  permitirPerfis(...PERFIS_SALARIOS),
  tratarAssincrono(configuracoesFinanceirasController.store),
);
colaboradoresRoutes.put(
  "/:id/configuracoes-financeiras/:configuracaoId",
  permitirPerfis(...PERFIS_SALARIOS),
  tratarAssincrono(configuracoesFinanceirasController.update),
);
colaboradoresRoutes.delete(
  "/:id/configuracoes-financeiras/:configuracaoId",
  permitirPerfis(...PERFIS_SALARIOS),
  tratarAssincrono(configuracoesFinanceirasController.destroy),
);
// [ROTA] CRUD do colaborador (DELETE inativa).
colaboradoresRoutes.get("/:id", tratarAssincrono(colaboradoresController.show));
colaboradoresRoutes.post("/", tratarAssincrono(colaboradoresController.store));
colaboradoresRoutes.put("/:id", tratarAssincrono(colaboradoresController.update));
colaboradoresRoutes.delete("/:id", tratarAssincrono(colaboradoresController.destroy));
