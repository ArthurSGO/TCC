/**
 * [ROTA][SEGURANCA] /api/fechamentos: Administrador e Gestor veem e fecham meses; só o
 * Administrador reabre.
 */

import { Router } from "express";
import { fechamentosController } from "../controllers/fechamentosController.js";
import { permitirPerfis } from "../middlewares/permitirPerfis.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const fechamentosRoutes = Router();
fechamentosRoutes.get("/", tratarAssincrono(fechamentosController.index));
fechamentosRoutes.post("/:competencia", tratarAssincrono(fechamentosController.fechar));
fechamentosRoutes.delete(
  "/:competencia",
  permitirPerfis("ADMINISTRADOR"),
  tratarAssincrono(fechamentosController.reabrir),
);
