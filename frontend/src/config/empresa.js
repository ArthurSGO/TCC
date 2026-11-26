/**
 * Nome do sistema, fuso e moeda da empresa da instalação. O main.jsx lê GET /api/configuracoes
 * antes de abrir as telas; se a API não responder, ficam os padrões abaixo (os mesmos do backend).
 */

export const empresa = {
  nomeSistema: "CODE BI",
  fuso: "America/Sao_Paulo",
  moeda: "BRL",
};

function fusoValido(fuso) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

export async function carregarEmpresa(baseURL) {
  try {
    const resposta = await fetch(`${baseURL}/configuracoes`);
    if (!resposta.ok) return;
    const dados = await resposta.json();
    if (typeof dados.nomeSistema === "string" && dados.nomeSistema.trim())
      empresa.nomeSistema = dados.nomeSistema.trim();
    if (typeof dados.fuso === "string" && fusoValido(dados.fuso)) empresa.fuso = dados.fuso;
    if (typeof dados.moeda === "string" && /^[A-Z]{3}$/.test(dados.moeda))
      empresa.moeda = dados.moeda;
  } catch {
    // Sem API (ou fora do ar): a tela de login mostra o erro ao tentar entrar.
  }
}

// Símbolo da moeda em português (R$, US$, €...).
export const simboloMoeda = () =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: empresa.moeda })
    .formatToParts(0)
    .find((parte) => parte.type === "currency")?.value ?? empresa.moeda;
