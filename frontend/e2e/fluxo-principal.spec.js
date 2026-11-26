/**
 * Fluxo principal no navegador: login, lançamento de horas pelo colaborador, aprovação pelo
 * administrador e relatório do projeto. As contas e os dados vêm do schema temporário criado em
 * e2e/preparar.js (senha de teste definida em backend/integracao/apoio/banco-e2e.mjs).
 */

import { expect, test } from "@playwright/test";

const SENHA = "E2e-Senha123@";
const DESCRICAO = "Testes de ponta a ponta";
const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

async function entrar(page, usuario, senha = SENHA) {
  await page.goto("/login");
  await page.locator("#login").fill(usuario);
  await page.locator("#senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  // Com a senha certa, espera sair do login antes de navegar para outra tela.
  if (senha === SENHA) await expect(page).not.toHaveURL(/\/login$/);
}

test.describe.serial("fluxo principal", () => {
  test("login recusa senha errada e entra com a certa", async ({ page }) => {
    await entrar(page, "admin-e2e", "senha-errada");
    await expect(page.getByRole("alert")).toContainText("Usuário ou senha inválidos");
    await entrar(page, "admin-e2e");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Dashboard Geral" })).toBeVisible();
  });

  test("colaborador lança horas em Minhas horas", async ({ page }) => {
    await entrar(page, "ana-e2e");
    await expect(page).toHaveURL(/\/minhas-horas$/);
    await page.getByRole("button", { name: /^Projeto:/ }).click();
    await page.getByRole("option", { name: "Portal E2E" }).click();
    await page.locator("#data").fill(hoje);
    // O campo tem máscara de centésimos: 200 vira 2,00 h.
    await page.locator("#horas").pressSequentially("200");
    await expect(page.locator("#horas")).toHaveValue(/^2,00/);
    await page.locator("#descricao").fill(DESCRICAO);
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("status")).toContainText("Horas lançadas");
    await expect(page.getByRole("row").filter({ hasText: DESCRICAO })).toContainText("Pendente");
  });

  test("administrador aprova as horas pendentes", async ({ page }) => {
    await entrar(page, "admin-e2e");
    await page.goto("/aprovacao-horas");
    const marcar = page.getByRole("checkbox", { name: /Marcar 2,00 h de Ana Lima/ });
    await marcar.check();
    await page.getByRole("button", { name: "Aprovar marcadas" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Aprovar" }).click();
    await expect(marcar).toHaveCount(0);
  });

  test("relatório do projeto: prévia e histórico", async ({ page }) => {
    await entrar(page, "admin-e2e");
    await page.goto("/relatorios");
    await page.getByText("Buscar projetos ou clientes").click();
    await page.getByRole("option", { name: /Portal E2E/ }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Ver prévia" }).click();
    await expect(page.getByRole("heading", { name: "Prévia do relatório" })).toBeVisible();
    await page.getByRole("button", { name: "Salvar no histórico" }).click();
    await expect(page.getByRole("heading", { name: /Relatório nº \d+/ })).toBeVisible();
  });
});
