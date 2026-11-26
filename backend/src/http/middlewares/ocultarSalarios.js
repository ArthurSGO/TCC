/**
 * [SEGURANCA] Para quem não vê dados salariais (perfil Gestor), tira o valor/hora de qualquer
 * resposta JSON: listas de colaboradores, dashboards, relatórios na tela etc. Os custos agregados
 * continuam, porque o Gestor acompanha o orçamento dos projetos.
 */

import { podeVerSalarios } from "./permitirPerfis.js";

export const CAMPOS_SALARIAIS = new Set(["valorHora", "valorHoraAplicado", "itemTabela"]);

export function semSalarios(valor) {
  if (Array.isArray(valor)) return valor.map(semSalarios);
  if (valor && typeof valor === "object")
    return Object.fromEntries(
      Object.entries(valor)
        .filter(([chave]) => !CAMPOS_SALARIAIS.has(chave))
        .map(([chave, item]) => [chave, semSalarios(item)]),
    );
  return valor;
}

export function ocultarSalarios(request, response, next) {
  if (podeVerSalarios(request.user)) return next();
  const json = response.json.bind(response);
  // Passa pelo JSON antes de filtrar para tratar Decimal e Date como o próprio Express faria.
  response.json = (corpo) =>
    json(corpo === undefined ? corpo : semSalarios(JSON.parse(JSON.stringify(corpo))));
  next();
}
