/**
 * [ROTA] /api/minhas-horas: o colaborador da conta logada lança, edita e exclui as próprias horas
 * pendentes. Aberta a todos os perfis; exige conta vinculada a um colaborador.
 */

import { Router } from "express";
import { minhasHorasController } from "../controllers/minhasHorasController.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const minhasHorasRoutes = Router();
minhasHorasRoutes.get("/", tratarAssincrono(minhasHorasController.index));
minhasHorasRoutes.get("/projetos", tratarAssincrono(minhasHorasController.projetos));
minhasHorasRoutes.post("/", tratarAssincrono(minhasHorasController.create));
minhasHorasRoutes.put("/:id", tratarAssincrono(minhasHorasController.update));
minhasHorasRoutes.delete("/:id", tratarAssincrono(minhasHorasController.remove));
