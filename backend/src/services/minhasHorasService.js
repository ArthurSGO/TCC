/**
 * [SERVICE][SEGURANCA] "Minhas horas": qualquer conta vinculada a um colaborador lança e consulta
 * as próprias horas. Só horas Pendentes podem ser editadas ou excluídas aqui; aprovar e faturar
 * continuam com gestores e administradores. As regras de lançamento (equipe, 24 h no dia, data até
 * hoje) são as mesmas do apontamentosService.
 */

import { apontamentosService } from "./apontamentosService.js";
import { minhasHorasRepository } from "../repositories/minhasHorasRepository.js";
import { ErroHttp } from "../utils/ErroHttp.js";
import { financeDate } from "../utils/datasFinanceiras.js";

function colaboradorDa(conta) {
  if (!conta?.colaboradorId)
    throw new ErroHttp(
      403,
      "Sua conta não está vinculada a um colaborador. Peça ao administrador para fazer o vínculo.",
    );
  return conta.colaboradorId;
}

// Horas de outra pessoa respondem 404, como se não existissem.
async function minhaHoraPendente(conta, id) {
  const colaboradorId = colaboradorDa(conta);
  const registro = await apontamentosService.getById(id).catch(() => null);
  if (!registro || registro.colaboradorId !== colaboradorId)
    throw new ErroHttp(404, "Apontamento não encontrado.");
  if (registro.status !== "PENDENTE")
    throw new ErroHttp(
      409,
      "Só horas pendentes podem ser alteradas. Depois de aprovadas, peça a correção ao gestor.",
    );
  return registro;
}

// Aqui a pessoa só lança em projetos em que participa da equipe na data trabalhada (no cadastro
// geral de apontamentos, o gestor pode lançar por qualquer pessoa).
async function conferirParticipacao(colaboradorId, projetoId, data) {
  if (!(await minhasHorasRepository.participaNaData(colaboradorId, projetoId, financeDate(data))))
    throw new ErroHttp(
      409,
      "Você não está na equipe deste projeto nessa data. Escolha outro projeto ou fale com o gestor.",
    );
}

export const minhasHorasService = {
  listar(conta, filtros) {
    return apontamentosService.list({ ...filtros, colaboradorId: colaboradorDa(conta) });
  },
  async projetos(conta) {
    const projetos = await minhasHorasRepository.projetosDaEquipe(colaboradorDa(conta));
    return projetos.map(({ cliente, equipe, ...projeto }) => ({
      ...projeto,
      cliente: cliente?.nome ?? null,
      periodos: equipe,
    }));
  },
  async criar(conta, dados) {
    const colaboradorId = colaboradorDa(conta);
    await conferirParticipacao(colaboradorId, dados.projetoId, dados.data);
    return apontamentosService.create({ ...dados, colaboradorId, status: "PENDENTE" });
  },
  async atualizar(conta, id, dados) {
    const anterior = await minhaHoraPendente(conta, id);
    if (dados.projetoId !== undefined || dados.data !== undefined)
      await conferirParticipacao(
        anterior.colaboradorId,
        dados.projetoId ?? anterior.projetoId,
        dados.data ?? anterior.data,
      );
    return apontamentosService.update(id, dados, conta);
  },
  async remover(conta, id) {
    await minhaHoraPendente(conta, id);
    await apontamentosService.remove(id, conta);
  },
};
