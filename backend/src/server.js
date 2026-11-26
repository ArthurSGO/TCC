/**
 * Ponto de entrada da API: sobe o servidor Express na porta do .env (PORT, padrão 3333).
 * Rodar com `pnpm run dev`.
 */

import { app } from "./app.js";
import { env, problemaSegredoJwt } from "./config/env.js";
import prisma from "./config/prisma.js";
import { agendarLembretes } from "./services/avisosService.js";
import { opcoesCadastroService } from "./services/opcoesCadastroService.js";

const problema = problemaSegredoJwt();
if (problema) {
  console.error(`A API não foi iniciada: ${problema}`);
  process.exit(1);
}

// Listas dos formulários: confere o banco e carrega a cópia usada na validação. Se o banco não
// responder agora, valem as listas iniciais até a próxima consulta das opções.
await opcoesCadastroService
  .preparar()
  .catch((error) =>
    console.error("Não foi possível carregar as listas de cadastro:", error.message),
  );

const server = app.listen(env.port, () => {
  console.log(`API do Sistema de Indicadores rodando em http://localhost:${env.port}`);
  agendarLembretes();
});

// Desligamento organizado (Ctrl+C ou parada do contêiner): para de aceitar conexões,
// espera as requisições em andamento terminarem e fecha a conexão com o banco. Se algo travar,
// encerra mesmo assim depois de 10 segundos.
let encerrando = false;
async function encerrar(sinal) {
  if (encerrando) return;
  encerrando = true;
  console.log(`${sinal} recebido: encerrando a API…`);
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
}
process.on("SIGINT", () => encerrar("SIGINT"));
process.on("SIGTERM", () => encerrar("SIGTERM"));
