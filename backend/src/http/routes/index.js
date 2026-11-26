/**
 * [ROTA] Registro de todas as rotas da API (/api/...). Rotas públicas ficam antes de
 * routes.use(autenticar); todas as demais exigem login.
 */

import { premiacaoRoutes } from "./premiacaoRoutes.js";
import { dashboardRoutes } from "./dashboardRoutes.js";
import { tarefasRoutes, sprintsRoutes } from "./tarefasRoutes.js";
import { Router } from "express";
import prisma from "../../config/prisma.js";
import { clientesRoutes } from "./clientesRoutes.js";
import { colaboradoresRoutes } from "./colaboradoresRoutes.js";
import { remuneracoesRoutes } from "./remuneracoesRoutes.js";
import { projetosRoutes } from "./projetosRoutes.js";
import { apontamentosRoutes } from "./apontamentosRoutes.js";
import {
  departamentosTi,
  cargosTi,
  niveisRemuneracao,
  papeisProjeto,
} from "../../schemas/opcoesCadastro.js";
import { autenticacaoRoutes } from "./autenticacaoRoutes.js";
import { autenticar } from "../middlewares/autenticar.js";
import { bonificacoesPapeisRoutes } from "./bonificacoesPapeisRoutes.js";
import { relatoriosRoutes } from "./relatoriosRoutes.js";
import { importacoesRoutes } from "./importacoesRoutes.js";
import { usuariosRoutes } from "./usuariosRoutes.js";
import { minhasHorasRoutes } from "./minhasHorasRoutes.js";
import { permitirPerfis, PERFIS_SALARIOS } from "../middlewares/permitirPerfis.js";
import { ocultarSalarios } from "../middlewares/ocultarSalarios.js";
import { fechamentosRoutes } from "./fechamentosRoutes.js";
import { lembretesRoutes } from "./lembretesRoutes.js";

export const routes = Router();

// [ROTA] Pública: confere se a API está no ar.
routes.get("/health", (request, response) => {
  response.json({
    status: "ok",
    service: "sistema-indicadores-api",
  });
});

// [ROTA] Pública: confere se a API consegue falar com o banco. Responde 503 quando o PostgreSQL
// não responde; serve para monitoramento e para o healthcheck de contêineres.
routes.get("/health/pronto", async (request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.json({ status: "ok", banco: "ok" });
  } catch {
    response.status(503).json({ status: "indisponivel", banco: "indisponivel" });
  }
});

// [ROTA] Pública: login, esqueci a senha e redefinição (http/routes/autenticacaoRoutes.js).
routes.use("/auth", autenticacaoRoutes);
// [SEGURANCA] Daqui para baixo toda rota exige token válido (http/middlewares/autenticar.js).
routes.use(autenticar);
// [SEGURANCA] Aberta a todos os perfis: cada conta só vê e altera as horas do próprio colaborador.
routes.use("/minhas-horas", minhasHorasRoutes);
// [SEGURANCA] Contas de acesso: só administradores.
routes.use("/usuarios", permitirPerfis("ADMINISTRADOR"), usuariosRoutes);
// [SEGURANCA] Daqui para baixo (dashboards, cadastros, financeiro, relatórios...): só
// administradores, financeiro e gestores. O perfil Colaborador recebe 403.
routes.use(permitirPerfis("ADMINISTRADOR", "GESTOR", "FINANCEIRO"));
// [SEGURANCA] Gestor não recebe o valor/hora em nenhuma resposta JSON.
routes.use(ocultarSalarios);
routes.use("/dashboard", dashboardRoutes);
// [SEGURANCA] Tabela de remuneração e bonificações: só Administrador e Financeiro.
routes.use("/bonificacoes-papeis", permitirPerfis(...PERFIS_SALARIOS), bonificacoesPapeisRoutes);
// [ROTA] Listas fixas dos formulários (cargos, papéis no projeto, níveis, departamentos).
routes.get("/opcoes-cadastro", (request, response) => {
  // `funcoes` é apenas um alias de compatibilidade para clientes antigos da API.
  response.json({
    cargos: cargosTi,
    niveisRemuneracao,
    papeisProjeto,
    departamentos: departamentosTi,
    funcoes: cargosTi,
  });
});
// [ROTA] Cadastros e operação; cada arquivo *Routes.js liga o caminho ao método do controller.
routes.use("/clientes", clientesRoutes);
routes.use("/colaboradores", colaboradoresRoutes);
routes.use("/remuneracoes", permitirPerfis(...PERFIS_SALARIOS), remuneracoesRoutes);
routes.use("/projetos", projetosRoutes);
routes.use("/apontamentos", apontamentosRoutes);

routes.use("/tarefas", tarefasRoutes);
routes.use("/sprints", sprintsRoutes);

routes.use("/premiacoes", premiacaoRoutes);
routes.use("/relatorios", relatoriosRoutes);
routes.use("/importacoes", importacoesRoutes);
routes.use("/fechamentos", fechamentosRoutes);
routes.use("/lembretes", lembretesRoutes);
