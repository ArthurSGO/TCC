/**
 * Monta a aplicação Express: CORS, leitura de JSON, rotas em /api e, por último, os
 * tratadores de erro.
 * Caminho de uma requisição: rota (http/routes) -> controller (http/controllers) -> schema Zod
 * (schemas) -> service (services) -> repository (repositories) -> Prisma -> PostgreSQL.
 */

import cors from "cors";
import express from "express";
import { tratarErros, rotaNaoEncontrada } from "./http/middlewares/tratamentoErros.js";
import { routes } from "./http/routes/index.js";
import { env } from "./config/env.js";

export const app = express();

// Não anuncia que a API roda em Express.
app.disable("x-powered-by");
// Atrás de um proxy (Caddy na publicação), o IP de quem acessa vem do X-Forwarded-For.
if (env.trustProxy) app.set("trust proxy", env.trustProxy);
// Cabeçalhos de proteção em todas as respostas: o navegador não adivinha o tipo do
// conteúdo, não exibe a API dentro de iframes nem envia o endereço de origem para outros sites. A
// API só devolve JSON e arquivos, então nenhum script ou estilo dela precisa ser executado.
app.use((request, response, next) => {
  response.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-site",
  });
  if (env.nodeEnv === "production")
    response.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});

// O front lê o nome do arquivo baixado (planilhas) pelo Content-Disposition.
// CORS só para os endereços do front (CORS_ORIGINS ou FRONTEND_URL); outros sites não
// conseguem chamar a API pelo navegador. Expõe Content-Disposition para o navegador ler o nome dos
// arquivos baixados.
app.use(cors({ origin: env.corsOrigins, exposedHeaders: ["Content-Disposition"] }));
// Uma linha por requisição ao terminar: método, caminho (sem a query string, que pode ter
// termos de busca), status, duração e usuário logado.
if (env.logRequisicoes)
  app.use((request, response, next) => {
    const inicio = process.hrtime.bigint();
    response.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
      const usuario = request.user ? ` usuario=${request.user.id}` : "";
      console.log(
        `${new Date().toISOString()} ${request.method} ${request.originalUrl.split("?")[0]} ${response.statusCode} ${ms.toFixed(0)}ms${usuario}`,
      );
    });
    next();
  });
// Lê o corpo JSON das requisições para request.body.
app.use(express.json());

app.get("/", (request, response) => {
  response.json({
    message: "API do Sistema de Indicadores",
    health: "/api/health",
    resources: [
      "/api/clientes",
      "/api/colaboradores",
      "/api/colaboradores/:id/configuracoes-financeiras",
      "/api/remuneracoes",
      "/api/projetos",
      "/api/projetos/papeis",
      "/api/projetos/:id/equipe",
    ],
  });
});

// Todas as rotas da API ficam abaixo de /api (ver http/routes/index.js).
app.use("/api", routes);

// Depois das rotas: endereço inexistente responde 404 e qualquer erro lançado cai no
// tratarErros.
app.use(rotaNaoEncontrada);
app.use(tratarErros);
