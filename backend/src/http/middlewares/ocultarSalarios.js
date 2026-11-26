/**
 * [SEGURANCA] Para quem não vê dados salariais (perfil Gestor), tira das respostas JSON tudo o que
 * permite chegar ao valor/hora de alguém:
 * - o próprio valor/hora (em qualquer lugar);
 * - o custo de cada lançamento e de cada pessoa (linhas com colaborador e listas de colaboradores);
 * - no dashboard de um colaborador, todos os custos, bônus, orçamento e assertividade.
 * Os custos agregados por projeto, cliente e equipe continuam, para o Gestor acompanhar o
 * orçamento.
 */

import { podeVerSalarios } from "./permitirPerfis.js";

export const CAMPOS_SALARIAIS = new Set(["valorHora", "valorHoraAplicado", "itemTabela"]);
export const CAMPOS_CUSTO = new Set(["custo", "custoBase", "bonificacao", "percentual"]);
const CUSTO_DO_COLABORADOR = /^(custo|bonificacao|percentual|assertividade|acumulado|orcamento)/i;

const ehObjeto = (valor) => valor && typeof valor === "object" && !Array.isArray(valor);
// Linha de uma pessoa ou de um lançamento: tem o colaborador.
const ehPessoal = (objeto) => "colaboradorId" in objeto || "colaborador" in objeto;

export function semSalarios(valor, { listaDePessoas = false, tudo = false } = {}) {
  if (Array.isArray(valor)) return valor.map((item) => semSalarios(item, { listaDePessoas, tudo }));
  if (!ehObjeto(valor)) return valor;
  const pessoal = listaDePessoas || ehPessoal(valor);
  return Object.fromEntries(
    Object.entries(valor)
      .filter(([chave]) => !CAMPOS_SALARIAIS.has(chave))
      .filter(([chave]) => !(pessoal && CAMPOS_CUSTO.has(chave)))
      .filter(([chave]) => !(tudo && CUSTO_DO_COLABORADOR.test(chave)))
      .map(([chave, item]) => [
        chave,
        semSalarios(item, {
          listaDePessoas: chave === "colaboradores" && Array.isArray(item),
          tudo,
        }),
      ]),
  );
}

const DASHBOARD_DO_COLABORADOR = /^\/api\/dashboard\/colaboradores\/\d+/;

export function ocultarSalarios(request, response, next) {
  if (podeVerSalarios(request.user)) return next();
  const tudo = DASHBOARD_DO_COLABORADOR.test(request.originalUrl);
  const json = response.json.bind(response);
  // Passa pelo JSON antes de filtrar para tratar Decimal e Date como o próprio Express faria.
  response.json = (corpo) =>
    json(corpo === undefined ? corpo : semSalarios(JSON.parse(JSON.stringify(corpo)), { tudo }));
  next();
}
