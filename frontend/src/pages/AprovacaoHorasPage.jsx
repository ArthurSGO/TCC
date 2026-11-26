/**
 * [TELA] Aprovação de horas (Administrador e Gestor): lista só as horas Pendentes, com filtros, e
 * aprova de uma vez as marcadas ou todas as que o filtro encontrar. Cada aprovação fica no
 * histórico de apontamentos com quem aprovou.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCheck, Filter, RotateCcw } from "lucide-react";
import { api } from "../api/conexao.js";
import { DialogoAjuda } from "../components/comum/DialogoAjuda.jsx";
import { DialogoConfirmacao } from "../components/comum/DialogoConfirmacao.jsx";
import { PaginacaoTabela } from "../components/comum/PaginacaoTabela.jsx";
import { SelecaoComBusca } from "../components/comum/SelecaoComBusca.jsx";
import { LembreteSemanal } from "../components/apontamentos/LembreteSemanal.jsx";

const POR_PAGINA = 50;
const FILTRO_VAZIO = { colaboradorId: "", projetoId: "", dataInicio: "", dataFim: "", busca: "" };
const erroDa = (error, padrao) => error.response?.data?.message || padrao;
const dataBr = (valor) => new Date(valor).toLocaleDateString("pt-BR", { timeZone: "UTC" });
const horasBr = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const numero = (valor) => Number(valor).toLocaleString("pt-BR");
const listaDe = (data) => (Array.isArray(data) ? data : (data?.itens ?? []));

// Só os campos preenchidos vão para a API.
function filtroDaApi(filtro) {
  return Object.fromEntries(
    Object.entries(filtro)
      .filter(([, valor]) => String(valor).trim() !== "")
      .map(([chave, valor]) => [
        chave,
        chave.endsWith("Id") ? Number(valor) : String(valor).trim(),
      ]),
  );
}

export function AprovacaoHorasPage() {
  const [colaboradores, setColaboradores] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [rascunho, setRascunho] = useState(FILTRO_VAZIO);
  const [filtro, setFiltro] = useState(FILTRO_VAZIO);
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState({ itens: [], total: 0 });
  const [carregando, setCarregando] = useState(true);
  const [marcados, setMarcados] = useState(() => new Set());
  const [confirmando, setConfirmando] = useState(null);
  const [aprovando, setAprovando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  useEffect(() => {
    Promise.all([api.get("/colaboradores"), api.get("/projetos")])
      .then(([pessoas, projs]) => {
        setColaboradores(listaDe(pessoas.data));
        setProjetos(listaDe(projs.data));
      })
      .catch((error) => setErro(erroDa(error, "Não foi possível carregar os filtros.")));
  }, []);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const { data } = await api.get("/apontamentos", {
        params: { ...filtroDaApi(filtro), status: "PENDENTE", pagina, porPagina: POR_PAGINA },
      });
      setLista(data);
    } catch (error) {
      setErro(erroDa(error, "Não foi possível carregar as horas pendentes."));
    } finally {
      setCarregando(false);
    }
  }, [filtro, pagina]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  const opcoesColaborador = useMemo(
    () => [
      { value: "", label: "Todos os colaboradores" },
      ...colaboradores.map((pessoa) => ({ value: String(pessoa.id), label: pessoa.nomeCompleto })),
    ],
    [colaboradores],
  );
  const opcoesProjeto = useMemo(
    () => [
      { value: "", label: "Todos os projetos" },
      ...projetos.map((projeto) => ({ value: String(projeto.id), label: projeto.nome })),
    ],
    [projetos],
  );

  const idsDaPagina = lista.itens.map((item) => item.id);
  const paginaToda = idsDaPagina.length > 0 && idsDaPagina.every((id) => marcados.has(id));
  const horasMarcadas = lista.itens
    .filter((item) => marcados.has(item.id))
    .reduce((soma, item) => soma + Number(item.horas), 0);

  function mudarRascunho(event) {
    const { name, value } = event.target;
    setRascunho((atual) => ({ ...atual, [name]: value }));
  }
  function aplicar(event) {
    event.preventDefault();
    setFiltro(rascunho);
    setPagina(1);
    setMarcados(new Set());
  }
  function limpar() {
    setRascunho(FILTRO_VAZIO);
    setFiltro(FILTRO_VAZIO);
    setPagina(1);
    setMarcados(new Set());
  }
  function alternar(id) {
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }
  function alternarPagina() {
    setMarcados((atual) => {
      const novo = new Set(atual);
      for (const id of idsDaPagina) {
        if (paginaToda) novo.delete(id);
        else novo.add(id);
      }
      return novo;
    });
  }

  async function aprovar() {
    const pedido = confirmando;
    setConfirmando(null);
    setErro("");
    setSucesso("");
    setAprovando(true);
    try {
      const corpo =
        pedido.tipo === "marcadas" ? { ids: [...marcados] } : { filtro: filtroDaApi(filtro) };
      const { data } = await api.post("/apontamentos/aprovacao", corpo);
      setSucesso(
        `${numero(data.aprovados)} ${data.aprovados === 1 ? "apontamento aprovado" : "apontamentos aprovados"}.` +
          (data.ignorados
            ? ` ${numero(data.ignorados)} já não estavam pendentes e ficaram como estavam.`
            : ""),
      );
      setMarcados(new Set());
      if (pagina === 1) await carregar();
      else setPagina(1);
    } catch (error) {
      setErro(erroDa(error, "Não foi possível aprovar as horas."));
    } finally {
      setAprovando(false);
    }
  }

  const totalPaginas = Math.max(1, Math.ceil(lista.total / POR_PAGINA));
  const inicio = lista.total ? (pagina - 1) * POR_PAGINA + 1 : 0;
  const filtrando = Object.values(filtro).some((valor) => String(valor).trim() !== "");

  return (
    <section className="content-panel">
      <header className="page-header">
        <div>
          <span className="eyebrow">Operação</span>
          <div className="dashboard-title-row">
            <h1>Aprovação de horas</h1>
            <DialogoAjuda title="Ajuda — Aprovação de horas">
              <section>
                <h3>O que aparece aqui</h3>
                <p>
                  Só as horas Pendentes, lançadas pelos colaboradores em Minhas horas ou no cadastro
                  de apontamentos. Use os filtros para revisar por pessoa, projeto ou período.
                </p>
              </section>
              <section>
                <h3>Aprovar</h3>
                <p>
                  Marque as linhas e use Aprovar marcadas, ou aprove de uma vez todas as horas que o
                  filtro encontrar (até 5.000 por vez). Cada aprovação fica no histórico de
                  apontamentos com o seu usuário. Horas aprovadas por outra pessoa no meio do
                  caminho são ignoradas.
                </p>
              </section>
              <section>
                <h3>Corrigir</h3>
                <p>
                  Para corrigir uma hora antes de aprovar, edite-a em Apontamento de Horas. Depois
                  de aprovada, o colaborador não consegue mais alterá-la.
                </p>
              </section>
            </DialogoAjuda>
          </div>
        </div>
      </header>

      <form className="form-panel" onSubmit={aplicar} noValidate>
        <div className="form-title">
          <Filter size={18} />
          <strong>Filtrar horas pendentes</strong>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="filtro-colaborador">
              <span>Colaborador</span>
            </label>
            <SelecaoComBusca
              id="filtro-colaborador"
              name="colaboradorId"
              options={opcoesColaborador}
              value={rascunho.colaboradorId}
              onChange={mudarRascunho}
              placeholder="Todos os colaboradores"
              ariaLabel="Colaborador"
            />
          </div>
          <div className="field">
            <label htmlFor="filtro-projeto">
              <span>Projeto</span>
            </label>
            <SelecaoComBusca
              id="filtro-projeto"
              name="projetoId"
              options={opcoesProjeto}
              value={rascunho.projetoId}
              onChange={mudarRascunho}
              placeholder="Todos os projetos"
              ariaLabel="Projeto"
            />
          </div>
          <div className="field">
            <label htmlFor="filtro-inicio">
              <span>De</span>
            </label>
            <input
              id="filtro-inicio"
              name="dataInicio"
              type="date"
              value={rascunho.dataInicio}
              onChange={mudarRascunho}
            />
          </div>
          <div className="field">
            <label htmlFor="filtro-fim">
              <span>Até</span>
            </label>
            <input
              id="filtro-fim"
              name="dataFim"
              type="date"
              value={rascunho.dataFim}
              onChange={mudarRascunho}
            />
          </div>
          <div className="field field-wide">
            <label htmlFor="filtro-busca">
              <span>Descrição contém</span>
            </label>
            <input
              id="filtro-busca"
              name="busca"
              value={rascunho.busca}
              onChange={mudarRascunho}
              placeholder="Ex.: reunião"
            />
          </div>
        </div>
        <div className="actions-row">
          <button className="primary-button" type="submit">
            <Filter size={18} />
            Filtrar
          </button>
          <button className="secondary-button" type="button" onClick={limpar}>
            <RotateCcw size={18} />
            Limpar
          </button>
        </div>
      </form>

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

      <div className="table-panel">
        <div className="table-toolbar approval-toolbar">
          <span className="approval-summary" aria-live="polite">
            {carregando
              ? "Carregando…"
              : `${numero(lista.total)} ${lista.total === 1 ? "apontamento pendente" : "apontamentos pendentes"}${filtrando ? " no filtro" : ""}` +
                (marcados.size
                  ? ` · ${numero(marcados.size)} ${marcados.size === 1 ? "marcado" : "marcados"}${horasMarcadas ? ` (${horasBr(horasMarcadas)} h nesta página)` : ""}`
                  : "")}
          </span>
          <div className="actions-row">
            <button
              type="button"
              className="primary-button"
              disabled={!marcados.size || aprovando}
              onClick={() => setConfirmando({ tipo: "marcadas" })}
            >
              <CheckCheck size={18} />
              Aprovar marcadas
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={!lista.total || aprovando}
              onClick={() => setConfirmando({ tipo: "filtro" })}
            >
              <CheckCheck size={18} />
              {filtrando ? "Aprovar todas do filtro" : "Aprovar todas"}
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="approval-check">
                  <input
                    type="checkbox"
                    checked={paginaToda}
                    onChange={alternarPagina}
                    disabled={!idsDaPagina.length}
                    aria-label="Marcar todas desta página"
                    title="Marcar todas desta página"
                  />
                </th>
                <th>Data</th>
                <th>Colaborador</th>
                <th>Projeto</th>
                <th>Tarefa</th>
                <th>Horas</th>
                <th>Descrição</th>
              </tr>
            </thead>
            <tbody>
              {lista.itens.length === 0 ? (
                <tr>
                  <td className="empty-cell" colSpan={7}>
                    {carregando ? "Carregando horas pendentes" : "Nenhuma hora pendente"}
                  </td>
                </tr>
              ) : (
                lista.itens.map((item) => (
                  <tr key={item.id} className={marcados.has(item.id) ? "is-selected" : undefined}>
                    <td className="approval-check">
                      <input
                        type="checkbox"
                        checked={marcados.has(item.id)}
                        onChange={() => alternar(item.id)}
                        aria-label={`Marcar ${horasBr(item.horas)} h de ${item.colaborador?.nomeCompleto} em ${dataBr(item.data)}`}
                      />
                    </td>
                    <td>{dataBr(item.data)}</td>
                    <td>{item.colaborador?.nomeCompleto}</td>
                    <td>{item.projeto?.nome}</td>
                    <td>{item.tarefa?.titulo ?? "Sem tarefa"}</td>
                    <td>{horasBr(item.horas)}</td>
                    <td title={item.descricao}>
                      <span className="celula-limitada">{item.descricao}</span>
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
          rotulo="Páginas de horas pendentes"
        />
      </div>

      <LembreteSemanal />

      {confirmando && (
        <DialogoConfirmacao
          title="Aprovar horas"
          description={
            confirmando.tipo === "marcadas"
              ? `Aprovar ${numero(marcados.size)} ${marcados.size === 1 ? "apontamento marcado" : "apontamentos marcados"}?`
              : `Aprovar todos os ${numero(lista.total)} apontamentos pendentes${filtrando ? " do filtro" : " do sistema"}?`
          }
          confirmLabel="Aprovar"
          danger={false}
          onConfirm={aprovar}
          onCancel={() => setConfirmando(null)}
        />
      )}
    </section>
  );
}
