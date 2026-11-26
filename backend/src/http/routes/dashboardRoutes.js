/**
 * /api/dashboard: indicadores do Dashboard Geral, dashboards por projeto e por colaborador e
 * As opções dos filtros. Os filtros da URL passam pelo dashboardQuerySchema.
 */

import { Router } from "express";
import { tratarAssincrono } from "../../utils/tratarAssincrono.js";
import { dashboardQuerySchema, paginaDashboardSchema } from "../../schemas/dashboardSchemas.js";
import { dashboardService, paginarApontamentos } from "../../services/dashboardService.js";
import { lerId } from "../../utils/lerId.js";

export const dashboardRoutes = Router();
dashboardRoutes.get(
  "/projetos/:id",
  tratarAssincrono(async (request, response) => {
    const filtros = dashboardQuerySchema.parse(request.query);
    const pagina = paginaDashboardSchema.parse(request.query);
    response.json(
      paginarApontamentos(
        await dashboardService.project(lerId(request.params.id), filtros),
        pagina,
      ),
    );
  }),
);
dashboardRoutes.get(
  "/colaboradores/:id",
  tratarAssincrono(async (request, response) => {
    const filtros = dashboardQuerySchema.parse(request.query);
    const pagina = paginaDashboardSchema.parse(request.query);
    response.json(
      paginarApontamentos(
        await dashboardService.collaborator(lerId(request.params.id), filtros),
        pagina,
      ),
    );
  }),
);
dashboardRoutes.get(
  "/opcoes",
  tratarAssincrono(async (request, response) => {
    response.json(await dashboardService.options());
  }),
);
dashboardRoutes.get(
  "/",
  tratarAssincrono(async (request, response) => {
    response.json(await dashboardService.get(dashboardQuerySchema.parse(request.query)));
  }),
);
