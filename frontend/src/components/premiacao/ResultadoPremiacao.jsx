/**
 * Resultado de uma avaliação de premiação: nota, elegibilidade e percentual final.
 */

import React from "react";
import { IndicatorTasksTable, number, date } from "../dashboard/DashboardOperacional.jsx";
import { categories, percent } from "./formatos.js";

// Nota, elegibilidade e percentual final da avaliação.
export function AwardResult({ evaluation }) {
  const {
    conteudo: { resultado: result, base },
    status,
  } = evaluation;
  return (
    <section className="award-result">
      <h3>
        {evaluation.conteudo.colaborador.nome} · {evaluation.competencia} ·{" "}
        {categories[evaluation.categoria]}
      </h3>
      <p>{status === "CONCLUIDA" ? "Resultado preservado" : "Resultado do rascunho salvo"}</p>
      <div className="award-results-grid">
        {[
          ["Nota inicial", number(result.pontuacaoBase)],
          ["Deduções", number(result.deducoes)],
          [
            result.notaFinal == null ? "Nota provisória" : "Nota final",
            number(result.notaFinal ?? result.notaProvisoria),
          ],
          ["Percentual-base", percent(result.percentualBase)],
          ["Elegibilidade", percent(result.percentualElegivel)],
          ["Premiação final (%)", percent(result.percentualFinal)],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {result.motivos.map((reason) => (
        <p key={reason} className="feedback warning">
          {reason}
        </p>
      ))}
      <p>
        Elegibilidade:{" "}
        {result.origemPercentual === "INFORMADO"
          ? "informada com justificativa"
          : "por faixa de nota"}
        .
      </p>
      <p>
        Versão {evaluation.versao} · criada por {evaluation.criadoPor.nomeUsuario} em{" "}
        {date(evaluation.createdAt)}
        {evaluation.concluidoEm
          ? ` · concluída por ${evaluation.concluidoPor.nomeUsuario} em ${date(evaluation.concluidoEm)}`
          : ` · última alteração por ${evaluation.conteudo.atualizadoPor}`}
      </p>
      <details className="award-evidence">
        <summary>Base de conferência salva · {date(base.consultadaEm)}</summary>
        <p>{base.escopo}</p>
        <p>
          {base.projetos
            .map(
              (row) =>
                `${row.nome}${row.papeis.length ? ` (${row.papeis.map((role) => role.papel).join(", ")})` : " (sem papel registrado no mês)"}`,
            )
            .join("; ")}
        </p>
        <div className="award-results-grid">
          <div>
            <span>Assertividade das tarefas (contexto)</span>
            <strong>
              {percent(
                base.indicadores.assertividadeEstimativas ??
                  base.indicadores.assertividadeTarefasContexto,
              )}
            </strong>
          </div>
          <div>
            <span>Concluídas sem horas</span>
            <strong>
              {base.indicadores.tarefasSemHoras} / {base.indicadores.tarefasConcluidas}
            </strong>
          </div>
          <div>
            <span>Sem estimativa</span>
            <strong>
              {base.indicadores.tarefasSemEstimativa} / {base.indicadores.tarefas}
            </strong>
          </div>
        </div>
        <IndicatorTasksTable tasks={base.tarefas} individual={evaluation.categoria === "DEV"} />
      </details>
    </section>
  );
}
