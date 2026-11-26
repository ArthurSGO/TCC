/**
 * Regras de premiação: publicação de uma nova versão (critérios, deduções e faixas) e a lista
 * das versões publicadas.
 */

import React, { useState } from "react";
import { Plus, Save } from "lucide-react";
import { api } from "../../api/conexao.js";
import { PaginacaoTabela, usePaginacao } from "../comum/PaginacaoTabela.jsx";
import { date } from "../dashboard/DashboardOperacional.jsx";
import { categories, failure } from "./formatos.js";

// Publicação de uma versão das regras (critérios, deduções e faixas).
export function AwardRules({ models, rules, onSaved }) {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const paginacaoRegras = usePaginacao(rules);
  function start(source) {
    setDraft(JSON.parse(JSON.stringify(source)));
    setError("");
  }
  async function publish(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/premiacoes/regras", draft);
      await onSaved(data);
      setDraft(null);
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Regras e faixas</h2>
      <div className="actions-row">
        {Object.entries(models).map(([key, model]) => (
          <button
            key={key}
            className="secondary-button"
            disabled={busy}
            onClick={() => start(model)}
          >
            <Plus size={18} />
            Nova versão de {categories[key]}
          </button>
        ))}
      </div>
      {error && (
        <p className="feedback error" role="alert">
          {error}
        </p>
      )}
      {draft && (
        <form className="form-panel" onSubmit={publish}>
          <h3>Publicar regras de {categories[draft.categoria]}</h3>
          <fieldset disabled={busy} className="tasks-form-fields">
            <div className="form-grid">
              <label className="field">
                <span>Nome da versão</span>
                <input
                  required
                  minLength={3}
                  maxLength={150}
                  value={draft.nome}
                  onChange={(e) => setDraft({ ...draft, nome: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Pontuação inicial</span>
                <input
                  required
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={draft.pontuacaoBase}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pontuacaoBase: e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>
            <div className="award-rule-criteria">
              {draft.criterios.map((criterion, i) => (
                <label className="field" key={criterion.chave}>
                  <span>{criterion.titulo}</span>
                  <input
                    aria-label={`Dedução — ${criterion.titulo}`}
                    type="number"
                    required
                    min="0"
                    max="100"
                    step="0.01"
                    value={criterion.deducao}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        criterios: draft.criterios.map((row, index) =>
                          index === i
                            ? {
                                ...row,
                                deducao: e.target.value === "" ? "" : Number(e.target.value),
                              }
                            : row,
                        ),
                      })
                    }
                  />
                  <small>{criterion.fonte}</small>
                </label>
              ))}
            </div>
            <h3>Faixas de nota → elegibilidade (%)</h3>
            {!draft.faixas.length && (
              <p className="feedback warning">
                Nenhuma faixa configurada. A nota poderá ser calculada; o percentual automático
                ficará indisponível.
              </p>
            )}
            {draft.faixas.map((row, i) => (
              <div className="award-band" key={i}>
                {[
                  ["minimo", "Nota mínima"],
                  ["maximo", "Nota máxima"],
                  ["percentual", "Elegibilidade (%)"],
                ].map(([key, label]) => (
                  <label className="field" key={key}>
                    <span>{label}</span>
                    <input
                      type="number"
                      required
                      step={key === "percentual" ? "0.0001" : "0.01"}
                      min={key === "percentual" ? 0 : -5000}
                      max="100"
                      value={row[key]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          faixas: draft.faixas.map((value, index) =>
                            index === i
                              ? {
                                  ...value,
                                  [key]: e.target.value === "" ? "" : Number(e.target.value),
                                }
                              : value,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, faixas: draft.faixas.filter((_, index) => index !== i) })
                  }
                >
                  Remover faixa
                </button>
              </div>
            ))}
            <div className="actions-row">
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    faixas: [...draft.faixas, { minimo: "", maximo: "", percentual: "" }],
                  })
                }
              >
                Adicionar faixa
              </button>
              <button className="primary-button" type="submit">
                <Save size={18} />
                Publicar versão das regras
              </button>
              <button className="secondary-button" type="button" onClick={() => setDraft(null)}>
                Cancelar
              </button>
            </div>
          </fieldset>
        </form>
      )}
      <div className="dashboard-table">
        <table>
          <thead>
            <tr>
              <th>Versão publicada</th>
              <th>Categoria</th>
              <th>Critérios / faixas</th>
              <th>Criada em</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {paginacaoRegras.itensPaginados.map((rule) => (
              <tr key={rule.id}>
                <td title={rule.nome}>{rule.nome}</td>
                <td>{categories[rule.categoria]}</td>
                <td>
                  {rule.definicao.criterios.length} critérios · {rule.definicao.faixas.length}{" "}
                  faixas
                </td>
                <td>{date(rule.createdAt)}</td>
                <td>
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                      start({
                        nome: `${rule.nome} — revisão`,
                        categoria: rule.categoria,
                        ...rule.definicao,
                      })
                    }
                  >
                    Consultar / criar revisão
                  </button>
                </td>
              </tr>
            ))}
            {!rules.length && (
              <tr>
                <td colSpan={5} className="empty-cell">
                  Nenhuma versão publicada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <PaginacaoTabela
        pagina={paginacaoRegras.pagina}
        totalPaginas={paginacaoRegras.totalPaginas}
        totalItens={paginacaoRegras.totalItens}
        inicio={paginacaoRegras.inicio}
        fim={paginacaoRegras.fim}
        onPageChange={paginacaoRegras.setPagina}
        rotulo="Páginas de versões publicadas das regras"
      />
    </section>
  );
}
