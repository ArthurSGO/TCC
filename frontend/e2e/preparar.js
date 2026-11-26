/**
 * Prepara os testes no navegador: cria o schema temporário com dados mínimos
 * (backend/integracao/apoio/banco-e2e.mjs), sobe a API na porta 3334 e o front na 5174 apontando
 * para ele e devolve a limpeza, que o Playwright roda no fim (para os servidores e apaga o schema).
 */

import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const backend = path.join(frontend, "../backend");
const PORTA_API = 3334;
const PORTA_FRONT = 5174;

function banco(...args) {
  const resultado = spawnSync(process.execPath, ["integracao/apoio/banco-e2e.mjs", ...args], {
    cwd: backend,
    encoding: "utf8",
    windowsHide: true,
  });
  if (resultado.status !== 0)
    throw new Error(`banco-e2e ${args[0]} falhou:\n${resultado.stdout}\n${resultado.stderr}`);
  return resultado.stdout;
}

function parar(processo) {
  if (!processo || processo.exitCode !== null) return;
  // No Windows, o kill do Node não derruba os processos filhos.
  if (process.platform === "win32")
    spawnSync("taskkill", ["/pid", String(processo.pid), "/T", "/F"], { windowsHide: true });
  else processo.kill("SIGTERM");
}

async function esperar(url, nome, processo) {
  const limite = Date.now() + 60_000;
  while (Date.now() < limite) {
    if (processo.exitCode !== null) throw new Error(`${nome} terminou antes de responder.`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Ainda subindo.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${nome} não respondeu em ${url}.`);
}

export default async function preparar() {
  const { schema, url } = JSON.parse(banco("criar").trim().split("\n").at(-1));
  const processos = [];
  const limpar = async () => {
    processos.forEach(parar);
    banco("apagar", schema);
  };
  try {
    const front = `http://localhost:${PORTA_FRONT}`;
    const api = spawn(process.execPath, ["src/server.js"], {
      cwd: backend,
      env: {
        ...process.env,
        DATABASE_URL: url,
        PORT: String(PORTA_API),
        FRONTEND_URL: front,
        CORS_ORIGINS: front,
        EMAIL_AVISOS: "false",
        LEMBRETE_AUTOMATICO: "false",
        LOG_REQUISICOES: "false",
      },
      stdio: ["ignore", "ignore", "inherit"],
      windowsHide: true,
    });
    processos.push(api);
    const vite = spawn(
      process.execPath,
      ["node_modules/vite/bin/vite.js", "--port", String(PORTA_FRONT), "--strictPort"],
      {
        cwd: frontend,
        env: { ...process.env, VITE_API_URL: `http://localhost:${PORTA_API}/api` },
        stdio: ["ignore", "ignore", "inherit"],
        windowsHide: true,
      },
    );
    processos.push(vite);
    await esperar(`http://localhost:${PORTA_API}/api/health/pronto`, "A API", api);
    await esperar(front, "O front", vite);
  } catch (error) {
    await limpar();
    throw error;
  }
  return limpar;
}
