/**
 * [ROTA] /api/lembretes/semana: quem recebe o lembrete da semana anterior (GET) e envio manual
 * para quem ainda não recebeu (POST). Administrador e Gestor.
 */

import { Router } from "express";
import { lembretesController } from "../controllers/lembretesController.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const lembretesRoutes = Router();
lembretesRoutes.get("/semana", tratarAssincrono(lembretesController.previa));
lembretesRoutes.post("/semana", tratarAssincrono(lembretesController.enviar));
