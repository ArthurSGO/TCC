/**
 * [ROTA][SEGURANCA] /api/usuarios: contas de acesso (listar, criar com convite, editar perfil,
 * vínculo e status, reenviar convite). Só o perfil ADMINISTRADOR chega aqui (http/routes/index.js).
 */

import { Router } from "express";
import { usuariosController } from "../controllers/usuariosController.js";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";

export const usuariosRoutes = Router();
usuariosRoutes.get("/", tratarAssincrono(usuariosController.index));
usuariosRoutes.post("/", tratarAssincrono(usuariosController.create));
usuariosRoutes.put("/:id", tratarAssincrono(usuariosController.update));
usuariosRoutes.post("/:id/convite", tratarAssincrono(usuariosController.convite));
