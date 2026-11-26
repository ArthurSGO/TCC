/**
 * Listas de cadastro (só Administrador): cargos, departamentos, níveis de remuneração e papéis no
 * projeto que aparecem nos formulários. Inclui, renomeia (só o que ainda não é usado), muda a
 * ordem, desativa e exclui (só o que nunca foi usado).
 */

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Edit3, Plus, Power, Trash2, X } from "lucide-react";
import { api } from "../api/conexao.js";
import { DialogoAjuda } from "../components/comum/DialogoAjuda.jsx";
import { DialogoConfirmacao } from "../components/comum/DialogoConfirmacao.jsx";
import { EtiquetaStatus } from "../components/comum/EtiquetaStatus.jsx";

const erroDa = (error, padrao) =>
  error.response?.data?.errors?.[0]?.message || error.response?.data?.message || padrao;

const usoTexto = (total) =>
  total ? `${total} ${total === 1 ? "cadastro" : "cadastros"}` : "Sem uso";

export function ListasCadastroPage() {
  const [listas, setListas] = useState([]);
  const [tipo, setTipo] = useState("CARGO");
  const [carregando, setCarregando] = useState(true);
  const [novo, setNovo] = useState("");
  const [editando, setEditando] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [excluindo, setExcluindo] = useState(null);

  const carregar = useCallback(async () => {
    try {
      const { data } = await api.get("/opcoes-cadastro/gestao");
      setListas(data);
    } catch (error) {
      setErro(erroDa(error, "Não foi possível carregar as listas."));
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  const lista = listas.find((item) => item.tipo === tipo);
  const opcoes = lista?.opcoes ?? [];

  // Roda uma alteração, mostra o resultado e recarrega a lista.
  async function executar(acao, mensagem) {
    setOcupado(true);
    setErro("");
    setSucesso("");
    try {
      await acao();
      if (mensagem) setSucesso(mensagem);
      await carregar();
      return true;
    } catch (error) {
      setErro(erroDa(error, "Não foi possível salvar a alteração."));
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function incluir(event) {
    event.preventDefault();
    const nome = novo.trim();
    if (!nome) return setErro("Informe o nome da nova opção.");
    if (await executar(() => api.post("/opcoes-cadastro", { tipo, nome }), `"${nome}" incluído.`))
      setNovo("");
  }

  async function salvarNome(opcao) {
    const nome = editando.nome.trim();
    if (!nome) return setErro("Informe o nome.");
    if (nome === opcao.nome) return setEditando(null);
    if (await executar(() => api.put(`/opcoes-cadastro/${opcao.id}`, { nome }), "Nome alterado."))
      setEditando(null);
  }

  const alternar = (opcao) =>
    executar(
      () => api.put(`/opcoes-cadastro/${opcao.id}`, { ativo: !opcao.ativo }),
      opcao.ativo
        ? `"${opcao.nome}" desativado: sai das listas, mas os cadastros que já o usam continuam válidos.`
        : `"${opcao.nome}" ativado de novo.`,
    );

  const mover = (opcao, direcao) =>
    executar(() => api.post(`/opcoes-cadastro/${opcao.id}/mover`, { direcao }));

  async function excluir() {
    const opcao = excluindo;
    setExcluindo(null);
    await executar(() => api.delete(`/opcoes-cadastro/${opcao.id}`), `"${opcao.nome}" excluído.`);
  }

  return (
    <section className="content-panel">
      <header className="page-header">
        <div>
          <span className="eyebrow">Administração</span>
          <div className="dashboard-title-row">
            <h1>Listas de cadastro</h1>
            <DialogoAjuda title="Ajuda — Listas de cadastro">
              <section>
                <h3>Para que servem</h3>
                <p>
                  São as opções dos formulários: cargo e departamento do colaborador, nível da
                  tabela de remuneração e papel na equipe do projeto (que também define a
                  bonificação por papel).
                </p>
              </section>
              <section>
                <h3>Renomear, desativar e excluir</h3>
                <p>
                  Os cadastros guardam o nome da opção. Por isso só dá para renomear ou excluir uma
                  opção que ainda não foi usada. Uma opção em uso pode ser desativada: ela sai das
                  listas dos formulários, e os cadastros que já a usam continuam como estão.
                </p>
              </section>
              <section>
                <h3>Premiação</h3>
                <p>
                  Os papéis Product Owner, Scrum Master, Gerente de Projeto, Tech Lead e Líder
                  Técnico são avaliados na categoria PO/SM; todos os outros, inclusive papéis novos,
                  na categoria Dev.
                </p>
              </section>
            </DialogoAjuda>
          </div>
          <p className="page-description">
            Opções que aparecem nos formulários de colaboradores, remuneração e equipe dos projetos.
          </p>
        </div>
      </header>

      <div className="entries-history-situations" role="tablist" aria-label="Listas">
        {listas.map((item) => (
          <button
            key={item.tipo}
            type="button"
            role="tab"
            aria-selected={item.tipo === tipo}
            className={item.tipo === tipo ? "primary-button" : "secondary-button"}
            onClick={() => {
              setTipo(item.tipo);
              setEditando(null);
              setErro("");
              setSucesso("");
            }}
          >
            {item.rotulo} ({item.opcoes.length})
          </button>
        ))}
      </div>

      {erro && (
        <div className="feedback error" role="alert">
          {erro}
        </div>
      )}
      {sucesso && (
        <div className="feedback success" role="status">
          {sucesso}
        </div>
      )}

      <form className="form-panel" onSubmit={incluir} noValidate>
        <div className="form-title">
          <Plus size={18} />
          <strong>Nova opção em {lista?.rotulo.toLowerCase() ?? "…"}</strong>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="nova-opcao">
              <span>Nome *</span>
            </label>
            <input
              id="nova-opcao"
              value={novo}
              maxLength={80}
              onChange={(event) => setNovo(event.target.value)}
              disabled={ocupado || !lista}
            />
            <small className="field-help">
              Entra no fim da lista; use as setas para mudar a ordem.
            </small>
          </div>
        </div>
        <div className="actions-row">
          <button className="primary-button" type="submit" disabled={ocupado || !lista}>
            <Plus size={18} />
            Incluir
          </button>
        </div>
      </form>

      <div className="table-panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ordem</th>
                <th>Nome</th>
                <th>Situação</th>
                <th>Em uso</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {!opcoes.length ? (
                <tr>
                  <td className="empty-cell" colSpan={5}>
                    {carregando ? "Carregando listas..." : "Nenhuma opção nesta lista."}
                  </td>
                </tr>
              ) : (
                opcoes.map((opcao, indice) => {
                  const emEdicao = editando?.id === opcao.id;
                  return (
                    <tr key={opcao.id}>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button"
                            title="Subir"
                            aria-label={`Subir ${opcao.nome}`}
                            disabled={ocupado || indice === 0}
                            onClick={() => mover(opcao, "SUBIR")}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            title="Descer"
                            aria-label={`Descer ${opcao.nome}`}
                            disabled={ocupado || indice === opcoes.length - 1}
                            onClick={() => mover(opcao, "DESCER")}
                          >
                            <ArrowDown size={16} />
                          </button>
                        </div>
                      </td>
                      <td title={opcao.nome}>
                        {emEdicao ? (
                          <input
                            aria-label={`Novo nome para ${opcao.nome}`}
                            value={editando.nome}
                            maxLength={80}
                            autoFocus
                            onChange={(event) =>
                              setEditando((atual) => ({ ...atual, nome: event.target.value }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") salvarNome(opcao);
                              if (event.key === "Escape") setEditando(null);
                            }}
                          />
                        ) : (
                          opcao.nome
                        )}
                      </td>
                      <td>
                        <EtiquetaStatus status={opcao.ativo ? "ATIVO" : "INATIVO"} />
                      </td>
                      <td>{usoTexto(opcao.emUso)}</td>
                      <td>
                        <div className="row-actions">
                          {emEdicao ? (
                            <>
                              <button
                                type="button"
                                className="icon-button"
                                title="Salvar nome"
                                aria-label="Salvar nome"
                                disabled={ocupado}
                                onClick={() => salvarNome(opcao)}
                              >
                                <Check size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-button"
                                title="Cancelar"
                                aria-label="Cancelar"
                                onClick={() => setEditando(null)}
                              >
                                <X size={16} />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="icon-button"
                              title={
                                opcao.emUso
                                  ? "Em uso: não pode ser renomeado (crie outra opção e desative esta)"
                                  : "Renomear"
                              }
                              aria-label={`Renomear ${opcao.nome}`}
                              disabled={ocupado || opcao.emUso > 0}
                              onClick={() => setEditando({ id: opcao.id, nome: opcao.nome })}
                            >
                              <Edit3 size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-button"
                            title={opcao.ativo ? "Desativar" : "Ativar"}
                            aria-label={`${opcao.ativo ? "Desativar" : "Ativar"} ${opcao.nome}`}
                            disabled={ocupado}
                            onClick={() => alternar(opcao)}
                          >
                            <Power size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger"
                            title={
                              opcao.emUso ? "Em uso: não pode ser excluído (desative)" : "Excluir"
                            }
                            aria-label={`Excluir ${opcao.nome}`}
                            disabled={ocupado || opcao.emUso > 0}
                            onClick={() => setExcluindo(opcao)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {excluindo && (
        <DialogoConfirmacao
          title="Excluir opção"
          message={`Excluir "${excluindo.nome}" de ${lista?.rotulo.toLowerCase()}? A opção não é usada em nenhum cadastro.`}
          confirmLabel="Excluir"
          onConfirm={excluir}
          onCancel={() => setExcluindo(null)}
        />
      )}
    </section>
  );
}
