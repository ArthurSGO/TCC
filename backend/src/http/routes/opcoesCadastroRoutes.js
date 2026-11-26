/**
 * /api/opcoes-cadastro: listas dos formulários (cargos, departamentos, níveis e papéis).
 */

import { Router } from "express";
import { opcoesCadastroController as controller } from "../controllers/opcoesCadastroController.js";
import { permitirPerfis } from "../middlewares/permitirPerfis.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const opcoesCadastroRoutes = Router();
opcoesCadastroRoutes.get("/", tratarAssincrono(controller.listasAtivas));

// Daqui para baixo, só o Administrador edita as listas.
const somenteAdministrador = permitirPerfis("ADMINISTRADOR");
opcoesCadastroRoutes.get("/gestao", somenteAdministrador, tratarAssincrono(controller.gestao));
opcoesCadastroRoutes.post("/", somenteAdministrador, tratarAssincrono(controller.criar));
opcoesCadastroRoutes.put("/:id", somenteAdministrador, tratarAssincrono(controller.atualizar));
opcoesCadastroRoutes.post("/:id/mover", somenteAdministrador, tratarAssincrono(controller.mover));
opcoesCadastroRoutes.delete("/:id", somenteAdministrador, tratarAssincrono(controller.excluir));
