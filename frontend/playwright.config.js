/**
 * Testes de ponta a ponta no navegador (pnpm run test:e2e). O e2e/preparar.js cria um schema
 * temporário no PostgreSQL local e sobe a API (porta 3334) e o front (porta 5174) só para os
 * testes; no fim, derruba os dois e apaga o schema. Os dados do sistema não são tocados.
 */

import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.spec.js",
  globalSetup: "./e2e/preparar.js",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5174",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
