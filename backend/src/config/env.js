/**
 * [CONFIG] Lê as variáveis de ambiente do .env (porta, segredo do JWT, endereço do front, SMTP e
 * limites de tentativas de login). Copie .env.example para .env para configurar.
 */

import "dotenv/config";

// [VALIDACAO] Número inteiro positivo vindo do .env; valor inválido impede a API de subir, em vez
// de rodar com limite errado.
const positiveInteger = (name, fallback) => {
  const value = process.env[name] === undefined ? fallback : Number(process.env[name]);
  if (!Number.isSafeInteger(value) || value <= 0 || value > 86400000)
    throw new Error(`Configuração inválida: ${name}.`);
  return value;
};

// [VALIDACAO] Lista de inteiros positivos separados por vírgula (ex.: "10000,60000,300000").
const positiveIntegerList = (name, fallback) => {
  if (process.env[name] === undefined) return fallback;
  const values = process.env[name].split(",").map((item) => Number(item.trim()));
  if (
    !values.length ||
    values.some((value) => !Number.isSafeInteger(value) || value <= 0 || value > 86400000)
  )
    throw new Error(`Configuração inválida: ${name}.`);
  return values;
};

// Configuração usada pelo resto do backend (import { env } from "../config/env.js").
export const env = {
  port: Number(process.env.PORT || 3333),
  nodeEnv: process.env.NODE_ENV || "development",
  // [SEGURANCA] Segredo que assina os tokens de sessão (JWT_SECRET). Nunca versionar o .env.
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiration: process.env.JWT_EXPIRATION || "1d",
  // Registro de cada requisição no terminal (método, caminho, status e duração). Desligado nos
  // testes do node --test e com LOG_REQUISICOES=false.
  logRequisicoes: process.env.LOG_REQUISICOES
    ? process.env.LOG_REQUISICOES !== "false"
    : !process.env.NODE_TEST_CONTEXT,
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  // [SEGURANCA] Endereços do front que podem chamar a API pelo navegador (CORS). Lista separada por
  // vírgula em CORS_ORIGINS; sem ela, vale só o FRONTEND_URL.
  corsOrigins: (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((origem) => origem.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  // [SEGURANCA] Limites de tentativas de login por origem (IP) e por usuário, dentro de uma janela
  // de tempo.
  authLoginLimit: {
    originLimit: positiveInteger("AUTH_LOGIN_ORIGIN_LIMIT", 60),
    identifierLimit: positiveInteger("AUTH_LOGIN_IDENTIFIER_LIMIT", 10),
    windowMs: positiveInteger("AUTH_LOGIN_WINDOW_MS", 15 * 60 * 1000),
    // Bloqueio progressivo por usuário: 10 s, depois 1 min, depois 5 min (o último se repete).
    bloqueiosMs: positiveIntegerList("AUTH_LOGIN_BLOCKS_MS", [10000, 60000, 300000]),
  },
  // Envio de e-mail. O padrão aponta para o Mailpit do docker-compose (sem autenticação).
  mail: {
    host: process.env.SMTP_HOST || "localhost",
    port: positiveInteger("SMTP_PORT", 1025),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.MAIL_FROM || "CODE BI <nao-responda@codebi.local>",
  },
  // Avisos por e-mail (horas aprovadas e lembrete semanal). Desligados nos testes do node --test;
  // EMAIL_AVISOS=false desliga os dois.
  emailAvisos: process.env.EMAIL_AVISOS
    ? process.env.EMAIL_AVISOS !== "false"
    : !process.env.NODE_TEST_CONTEXT,
  lembretes: {
    // Envio automático às segundas, a partir desta hora (horário de Brasília).
    automatico: process.env.LEMBRETE_AUTOMATICO !== "false",
    hora: positiveInteger("LEMBRETE_HORA", 9),
    // Meta semanal: com 0, avisa só quem não lançou nada; com 40, quem lançou menos de 40 h.
    metaHoras: Number(process.env.LEMBRETE_META_HORAS ?? 0),
  },
  authForgotLimit: {
    originLimit: positiveInteger("AUTH_FORGOT_ORIGIN_LIMIT", 20),
    identifierLimit: positiveInteger("AUTH_FORGOT_IDENTIFIER_LIMIT", 5),
    windowMs: positiveInteger("AUTH_FORGOT_WINDOW_MS", 15 * 60 * 1000),
  },
  authResetLimit: {
    originLimit: positiveInteger("AUTH_RESET_ORIGIN_LIMIT", 20),
    identifierLimit: positiveInteger("AUTH_RESET_IDENTIFIER_LIMIT", 10),
    windowMs: positiveInteger("AUTH_RESET_WINDOW_MS", 15 * 60 * 1000),
  },
};

// [SEGURANCA] Confere o segredo do JWT antes de a API subir (server.js). Sem segredo a API não
// sobe; em produção, também recusa segredo curto ou o valor de exemplo do .env.example.
export function problemaSegredoJwt({ jwtSecret, nodeEnv } = env) {
  if (!jwtSecret) return "Configure JWT_SECRET no .env do backend.";
  if (nodeEnv === "production" && (jwtSecret.length < 32 || jwtSecret === "dev-secret"))
    return "Em produção, JWT_SECRET precisa ter pelo menos 32 caracteres aleatórios.";
  return null;
}
