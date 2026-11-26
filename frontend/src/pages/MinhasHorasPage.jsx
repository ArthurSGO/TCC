/**
 * [TELA] Minhas horas: a pessoa logada lança e consulta só as próprias horas, nos projetos em que
 * está na equipe. Horas Pendentes podem ser editadas ou excluídas; depois de aprovadas, a correção
 * fica com o gestor.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { api } from "../api/conexao.js";
import { DialogoAjuda } from "../components/comum/DialogoAjuda.jsx";
import { DialogoConfirmacao } from "../components/comum/DialogoConfirmacao.jsx";
import { EtiquetaStatus } from "../components/comum/EtiquetaStatus.jsx";
import { PaginacaoTabela } from "../components/comum/PaginacaoTabela.jsx";
import { SelecaoComBusca } from "../components/comum/SelecaoComBusca.jsx";
import { TextoAutoAjustavel } from "../components/comum/TextoAutoAjustavel.jsx";
import { entryStatusOptions } from "../config/opcoesProjeto.js";
import { todayBusinessDate } from "../utils/datasEmpresa.js";
import { formatHoras, formatHorasValor, parseHoras } from "../utils/formatosCadastro.js";

const POR_PAGINA = 20;
const formVazio = () => ({
  projetoId: "",
  tarefaId: "",
  data: todayBusinessDate(),
  horas: "",
  descricao: "",
});
const erroDa = (error, padrao) => error.response?.data?.message || padrao;
const dataBr = (valor) => new Date(valor).toLocaleDateString("pt-BR", { timeZone: "UTC" });
const horasBr = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function MinhasHorasPage() {
  const [projetos, setProjetos] = useState([]);
  const [lista, setLista] = useState({ itens: [], total: 0 });
  const [pagina, setPagina] = useState(1);
  const [status, setStatus] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(formVazio);
  const [editando, setEditando] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [excluindo, setExcluindo] = useState(null);
  const [semVinculo, setSemVinculo] = useState("");

  const carregarLista = useCallback(async () => {
    setCarregando(true);
    try {
      const { data } = await api.get("/minhas-horas", {
        params: { pagina, porPagina: POR_PAGINA, ...(status ? { status } : {}) },
      });
      setLista(data);
    } catch (error) {
      if (error.response?.status === 403) setSemVinculo(erroDa(error, ""));
      else setErro(erroDa(error, "Não foi possível carregar suas horas."));
    } finally {
      setCarregando(false);
    }
  }, [pagina, status]);

  useEffect(() => {
    carregarLista();
  }, [carregarLista]);

  useEffect(() => {
    api
      .get("/minhas-horas/projetos")
      .then(({ data }) => setProjetos(data))
      .catch((error) => {
        if (error.response?.status !== 403)
          setErro(erroDa(error, "Não foi possível carregar seus projetos."));
      });
  }, []);

  const opcoesProjeto = useMemo(
    () => [
      { value: "", label: "Selecione o projeto" },
      ...projetos.map((projeto) => ({
        value: String(projeto.id),
        label: projeto.cliente ? `${projeto.nome} — ${projeto.cliente}` : projeto.nome,
      })),
    ],
    [projetos],
  );
  const tarefas = useMemo(
    () => projetos.find((projeto) => String(projeto.id) === form.projetoId)?.tarefas ?? [],
    [projetos, form.projetoId],
  );

  function mudar(event) {
    const { name, value } = event.target;
    setForm((atual) => ({
      ...atual,
      [name]: name === "horas" ? formatHoras(value) : value,
      ...(name === "projetoId" ? { tarefaId: "" } : {}),
    }));
  }

  function limpar() {
    setForm(formVazio());
    setEditando(null);
    setErro("");
  }

  function editar(item) {
    setEditando(item);
    setForm({
      projetoId: String(item.projetoId),
      tarefaId: item.tarefaId ? String(item.tarefaId) : "",
      data: String(item.data).slice(0, 10),
      horas: formatHorasValor(item.horas),
      descricao: item.descricao,
    });
    setErro("");
    setSucesso("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function salvar(event) {
    event.preventDefault();
    setErro("");
    setSucesso("");
    const horas = parseHoras(form.horas);
    if (!form.projetoId) return setErro("Selecione o projeto.");
    if (!form.data) return setErro("Informe a data.");
    if (!horas) return setErro("Informe as horas trabalhadas.");
    if (form.descricao.trim().length < 3) return setErro("Descreva o que foi feito nessas horas.");
    const dados = {
      projetoId: Number(form.projetoId),
      tarefaId: form.tarefaId ? Number(form.tarefaId) : null,
      data: form.data,
      horas,
      descricao: form.descricao.trim(),
    };
    setSalvando(true);
    try {
      if (editando) {
        await api.put(`/minhas-horas/${editando.id}`, dados);
        setSucesso("Horas atualizadas.");
      } else {
        await api.post("/minhas-horas", dados);
        setSucesso("Horas lançadas. Elas ficam pendentes até a aprovação do gestor.");
      }
      limpar();
      if (pagina === 1) await carregarLista();
      else setPagina(1);
    } catch (error) {
      setErro(erroDa(error, "Não foi possível salvar as horas."));
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    const item = excluindo;
    setExcluindo(null);
    setErro("");
    setSucesso("");
    try {
      await api.delete(`/minhas-horas/${item.id}`);
      setSucesso("Lançamento excluído.");
      if (editando?.id === item.id) limpar();
      await carregarLista();
    } catch (error) {
      setErro(erroDa(error, "Não foi possível excluir o lançamento."));
    }
  }

  const totalPaginas = Math.max(1, Math.ceil(lista.total / POR_PAGINA));
  const inicio = lista.total ? (pagina - 1) * POR_PAGINA + 1 : 0;

  return (
    <section className="content-panel">
      <header className="page-header">
        <div>
          <span className="eyebrow">Operação</span>
          <div className="dashboard-title-row">
            <h1>Minhas horas</h1>
            <DialogoAjuda title="Ajuda — Minhas horas">
              <section>
                <h3>Lançar horas</h3>
                <p>
                  Escolha um projeto em que você está na equipe, a data e as horas trabalhadas. A
                  tarefa é opcional. O total do dia não pode passar de 24 h.
                </p>
              </section>
              <section>
                <h3>Aprovação</h3>
                <p>
                  Todo lançamento começa Pendente. Enquanto estiver pendente, você pode editar ou
                  excluir. Depois que o gestor aprova, a correção fica com ele.
                </p>
              </section>
            </DialogoAjuda>
          </div>
        </div>
      </header>

      {semVinculo ? (
        <div className="feedback warning" role="status">
          {semVinculo}
        </div>
      ) : (
        <>
          <div className="feedback-row">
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
          </div>

          <form className="form-panel" onSubmit={salvar} noValidate>
            <div className="form-title">
              <Plus size={18} />
              <strong>{editando ? "Editar lançamento" : "Lançar horas"}</strong>
            </div>
            {projetos.length === 0 && !carregando && (
              <p className="field-help">
                Você ainda não está na equipe de nenhum projeto ativo. Peça ao gestor para incluir
                você.
              </p>
            )}
            <fieldset className="form-fieldset" disabled={salvando}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="projetoId">
                    <span>Projeto *</span>
                  </label>
                  <SelecaoComBusca
                    id="projetoId"
                    name="projetoId"
                    options={opcoesProjeto}
                    value={form.projetoId}
                    onChange={mudar}
                    placeholder="Selecione o projeto"
                    ariaLabel="Projeto"
                    disabled={salvando}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="tarefaId">
                    <span>Tarefa</span>
                  </label>
                  <select
                    id="tarefaId"
                    name="tarefaId"
                    value={form.tarefaId}
                    onChange={mudar}
                    disabled={!form.projetoId}
                  >
                    <option value="">Sem tarefa</option>
                    {tarefas.map((tarefa) => (
                      <option key={tarefa.id} value={tarefa.id}>
                        {tarefa.titulo}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="data">
                    <span>Data *</span>
                  </label>
                  <input
                    id="data"
                    name="data"
                    type="date"
                    value={form.data}
                    max={todayBusinessDate()}
                    onChange={mudar}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="horas">
                    <span>Horas trabalhadas *</span>
                  </label>
                  <input
                    id="horas"
                    name="horas"
                    inputMode="numeric"
                    value={form.horas}
                    onChange={mudar}
                    placeholder="Ex.: 8,00 h"
                    required
                  />
                </div>
                <div className="field field-wide">
                  <label htmlFor="descricao">
                    <span>Descrição da atividade *</span>
                  </label>
                  <TextoAutoAjustavel
                    id="descricao"
                    name="descricao"
                    className="texto-auto"
                    value={form.descricao}
                    onChange={mudar}
                    placeholder="O que foi feito nessas horas"
                    required
                  />
                </div>
              </div>
            </fieldset>
            <div className="actions-row">
              <button className="primary-button" type="submit" disabled={salvando}>
                <Save size={18} />
                {salvando ? "Salvando" : "Salvar"}
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={limpar}
                disabled={salvando}
              >
                <RotateCcw size={18} />
                {editando ? "Cancelar" : "Limpar"}
              </button>
            </div>
          </form>

          <div className="table-panel">
            <div className="table-toolbar">
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPagina(1);
                }}
                title="Filtrar por status"
                aria-label="Filtrar por status"
              >
                <option value="">Todos os status</option>
                {entryStatusOptions.map((opcao) => (
                  <option key={opcao.value} value={opcao.value}>
                    {opcao.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Projeto</th>
                    <th>Tarefa</th>
                    <th>Horas</th>
                    <th>Descrição</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.itens.length === 0 ? (
                    <tr>
                      <td className="empty-cell" colSpan={7}>
                        {carregando ? "Carregando suas horas" : "Nenhum lançamento encontrado"}
                      </td>
                    </tr>
                  ) : (
                    lista.itens.map((item) => (
                      <tr key={item.id}>
                        <td>{dataBr(item.data)}</td>
                        <td>{item.projeto?.nome}</td>
                        <td>{item.tarefa?.titulo ?? "Sem tarefa"}</td>
                        <td>{horasBr(item.horas)}</td>
                        <td title={item.descricao}>
                          <span className="celula-limitada">{item.descricao}</span>
                        </td>
                        <td>
                          <EtiquetaStatus status={item.status} />
                        </td>
                        <td>
                          {item.status === "PENDENTE" ? (
                            <div className="row-actions">
                              <button
                                type="button"
                                className="icon-button"
                                onClick={() => editar(item)}
                                title="Editar"
                                aria-label={`Editar lançamento de ${dataBr(item.data)}`}
                              >
                                <Edit3 size={17} />
                              </button>
                              <button
                                type="button"
                                className="icon-button danger"
                                onClick={() => setExcluindo(item)}
                                title="Excluir"
                                aria-label={`Excluir lançamento de ${dataBr(item.data)}`}
                              >
                                <Trash2 size={17} />
                              </button>
                            </div>
                          ) : (
                            <span className="field-help">Com o gestor</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <PaginacaoTabela
              pagina={pagina}
              totalPaginas={totalPaginas}
              totalItens={lista.total}
              inicio={inicio}
              fim={Math.min(pagina * POR_PAGINA, lista.total)}
              onPageChange={setPagina}
              rotulo="Páginas de Minhas horas"
            />
          </div>
        </>
      )}

      {excluindo && (
        <DialogoConfirmacao
          title="Excluir lançamento"
          description={`Excluir as ${horasBr(excluindo.horas)} h de ${dataBr(excluindo.data)} em "${excluindo.projeto?.nome}"?`}
          confirmLabel="Excluir"
          onConfirm={excluir}
          onCancel={() => setExcluindo(null)}
        />
      )}
    </section>
  );
}
