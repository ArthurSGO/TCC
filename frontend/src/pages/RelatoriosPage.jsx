/**
 * Relatórios (/relatorios e /relatorios/:id): escolher projetos/clientes, período, filtros,
 * blocos e opções do relatório, conferir a prévia (que não é gravada), salvar no histórico (grava
 * uma cópia dos dados), personalizar e baixar PDF e Excel.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Eye, FileDown, FileSpreadsheet, Save, SlidersHorizontal, X } from "lucide-react";
import { api } from "../api/conexao.js";
import { AcoesPagina } from "../components/comum/AcoesPagina.jsx";
import { SelecaoEscopoRelatorio } from "../components/relatorios/SelecaoEscopoRelatorio.jsx";
import { SelecaoComBusca } from "../components/comum/SelecaoComBusca.jsx";
import { DialogoPersonalizacaoRelatorio } from "../components/relatorios/DialogoPersonalizacaoRelatorio.jsx";
import { AbasRelatorios } from "../components/relatorios/AbasRelatorios.jsx";
import {
  BLOCOS,
  BLOCOS_PADRAO,
  COLUNAS_CLIENTES,
  COLUNAS_PROJETOS,
  ORDENACOES,
  STATUS_HORAS,
} from "../config/blocosRelatorio.js";
export { BLOCOS } from "../config/blocosRelatorio.js";
import { projectStatusOptions } from "../config/opcoesProjeto.js";
import { salvarArquivo } from "../utils/baixarArquivos.js";
import { falhaDoArquivo, sucessoDoArquivo } from "../utils/relatorioArquivos.js";
import { RelatoriosHelp } from "../components/relatorios/AjudaRelatorios.jsx";
import { RelatorioPrevia } from "../components/relatorios/RelatorioPrevia.jsx";
import { TODOS_STATUS } from "../components/relatorios/formatosRelatorio.js";
export { RelatorioPrevia } from "../components/relatorios/RelatorioPrevia.jsx";
export { textoPeriodo } from "../components/relatorios/formatosRelatorio.js";

const TODAS_COLUNAS = COLUNAS_PROJETOS.map((item) => item.value);
const TODAS_COLUNAS_CLIENTES = COLUNAS_CLIENTES.map((item) => item.value);

const formularioVazio = () => ({
  projetoIds: [],
  clienteIds: [],
  dataInicio: "",
  dataFim: "",
  blocos: [...BLOCOS_PADRAO],
  titulo: "",
  observacoes: "",
  equipe: "",
  colaboradorId: "",
  statusProjeto: "",
  statusApontamentos: [...TODOS_STATUS],
  ordenacao: "NOME",
  colunasProjetos: [...TODAS_COLUNAS],
  colunasClientes: [...TODAS_COLUNAS_CLIENTES],
});

/** Mensagem do primeiro problema do formulário, ou vazio quando pode gerar. */
// Antes de gerar: "Selecione ao menos um filtro para gerar o relatório." e "Selecione
// ao menos um bloco de dados para o relatório."
export function validarFormulario(form) {
  if (
    !form.projetoIds.length &&
    !form.clienteIds?.length &&
    !form.dataInicio &&
    !form.dataFim &&
    !form.equipe &&
    !form.colaboradorId
  )
    return "Selecione ao menos um filtro para gerar o relatório.";
  if (form.dataInicio && form.dataFim && form.dataFim < form.dataInicio)
    return "A data final não pode ser anterior à inicial.";
  if (!form.blocos.length) return "Selecione ao menos um bloco de dados para o relatório.";
  if (form.statusApontamentos && !form.statusApontamentos.length)
    return "Selecione ao menos um status das horas.";
  if (form.titulo && form.titulo.trim().length > 120)
    return "O título pode ter até 120 caracteres.";
  if (form.observacoes && form.observacoes.trim().length > 1000)
    return "As observações podem ter até 1000 caracteres.";
  return "";
}

/**
 * Corpo enviado para a prévia e para salvar. Opções no valor padrão não são enviadas, então o
 * pedido mais simples continua igual ao de antes da personalização.
 */
export function corpoDoPedido(form) {
  const status = form.statusApontamentos ?? TODOS_STATUS;
  const colunas = form.colunasProjetos ?? TODAS_COLUNAS;
  const colunasClientes = form.colunasClientes ?? TODAS_COLUNAS_CLIENTES;
  return {
    projetoIds: form.projetoIds.map(Number),
    ...(form.clienteIds?.length ? { clienteIds: form.clienteIds.map(Number) } : {}),
    dataInicio: form.dataInicio || null,
    dataFim: form.dataFim || null,
    blocos: form.blocos,
    ...(form.titulo?.trim() ? { titulo: form.titulo.trim() } : {}),
    ...(form.observacoes?.trim() ? { observacoes: form.observacoes.trim() } : {}),
    ...(form.equipe ? { equipe: form.equipe } : {}),
    ...(form.colaboradorId ? { colaboradorId: Number(form.colaboradorId) } : {}),
    ...(form.statusProjeto ? { statusProjeto: form.statusProjeto } : {}),
    ...(status.length !== TODOS_STATUS.length ? { statusApontamentos: status } : {}),
    ...(form.ordenacao && form.ordenacao !== "NOME" ? { ordenacao: form.ordenacao } : {}),
    ...(form.blocos.includes("PROJETOS") && colunas.length !== TODAS_COLUNAS.length
      ? { colunasProjetos: colunas }
      : {}),
    ...(form.blocos.includes("CLIENTES") && colunasClientes.length !== TODAS_COLUNAS_CLIENTES.length
      ? { colunasClientes }
      : {}),
  };
}

/** Formulário preenchido com as escolhas gravadas em um relatório (para refazê-lo). */
function formularioDoRelatorio(relatorio) {
  const { filtros = {}, opcoes = {}, blocos } = relatorio.conteudo;
  return {
    ...formularioVazio(),
    projetoIds: (filtros.projetoIds ?? []).map(String),
    clienteIds: [],
    dataInicio: filtros.dataInicio ?? "",
    dataFim: filtros.dataFim ?? "",
    blocos,
    titulo: opcoes.titulo ?? "",
    observacoes: opcoes.observacoes ?? "",
    equipe: filtros.equipe ?? "",
    colaboradorId: filtros.colaboradorId ? String(filtros.colaboradorId) : "",
    statusProjeto: filtros.statusProjeto ?? "",
    statusApontamentos: filtros.statusApontamentos ?? [...TODOS_STATUS],
    ordenacao: opcoes.ordenacao ?? "NOME",
    colunasProjetos: opcoes.colunasProjetos ?? [...TODAS_COLUNAS],
    colunasClientes: opcoes.colunasClientes ?? [...TODAS_COLUNAS_CLIENTES],
  };
}

const FORMATOS_ARQUIVO = { pdf: "PDF", xlsx: "Excel" };

function mensagemDeErro(error, padrao) {
  return error.response?.data?.errors?.[0]?.message || error.response?.data?.message || padrao;
}

// Alterna um valor numa lista mantendo a ordem de referência.
const alternar = (lista, valor, ordem) =>
  lista.includes(valor)
    ? lista.filter((item) => item !== valor)
    : ordem.filter((item) => item === valor || lista.includes(item));

// Componente da tela.
export function RelatoriosPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(formularioVazio);
  const [projetos, setProjetos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [equipes, setEquipes] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [personalizando, setPersonalizando] = useState(false);
  const [opcoesErro, setOpcoesErro] = useState("");
  const [relatorio, setRelatorio] = useState(null);
  // Prévia ainda não gravada: o pedido que a gerou e se o formulário mudou depois dela.
  const [previa, setPrevia] = useState(null);
  const [desatualizada, setDesatualizada] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [gerando, setGerando] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState(null);
  const [baixando, setBaixando] = useState("");
  const [retornoArquivo, setRetornoArquivo] = useState(null);
  const pedido = useRef(null);
  const relatorioAtual = useRef(null);
  relatorioAtual.current = relatorio;

  const carregarOpcoes = useCallback(async () => {
    try {
      const { data } = await api.get("/dashboard/opcoes");
      setProjetos(data.projetos ?? []);
      setClientes(data.clientes ?? []);
      setEquipes((data.equipes ?? []).filter(Boolean));
      setColaboradores(data.colaboradores ?? []);
      setOpcoesErro("");
    } catch (error) {
      setOpcoesErro(mensagemDeErro(error, "Não foi possível carregar a lista de projetos."));
    }
  }, []);

  // Abre um relatório gerado (GET /relatorios/:id).
  const carregarRelatorio = useCallback(async (relatorioId, signal) => {
    setCarregando(true);
    setErro("");
    try {
      const { data } = await api.get(`/relatorios/${relatorioId}`, { signal });
      if (!signal?.aborted) setRelatorio(data);
    } catch (error) {
      if (signal?.aborted) return;
      setRelatorio(null);
      setErro(mensagemDeErro(error, "Não foi possível abrir o relatório."));
    } finally {
      if (!signal?.aborted) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarOpcoes();
  }, [carregarOpcoes]);

  useEffect(() => {
    setPersonalizando(false);
    if (!id) {
      setRelatorio(null);
      return undefined;
    }
    // O relatório recém-salvo já veio na resposta; só consulta ao abrir pelo endereço.
    if (String(relatorioAtual.current?.id) === id) return undefined;
    setPrevia(null);
    const controller = new AbortController();
    carregarRelatorio(id, controller.signal);
    return () => controller.abort();
  }, [id, carregarRelatorio]);

  useEffect(() => () => pedido.current?.abort(), []);

  // O aviso de download vale só para o relatório em que foi feito.
  useEffect(() => setRetornoArquivo(null), [relatorio?.id]);

  // O arquivo é gerado no servidor a partir da mesma fotografia da prévia, com o login atual.
  // Download do PDF ou do Excel; mensagens de sucesso e de falha em
  // utils/relatorioArquivos.js.
  async function baixar(formato) {
    setBaixando(formato);
    setRetornoArquivo(null);
    try {
      const response = await api.get(`/relatorios/${relatorio.id}/${formato}`, {
        responseType: "blob",
      });
      const nome = salvarArquivo(response, `relatorio-${relatorio.id}.${formato}`);
      setRetornoArquivo({ tipo: "success", texto: sucessoDoArquivo(formato, nome) });
    } catch (error) {
      setRetornoArquivo({
        tipo: "error",
        texto: await falhaDoArquivo(
          error,
          formato,
          `Não foi possível gerar o ${FORMATOS_ARQUIVO[formato]}. Tente novamente.`,
        ),
      });
    } finally {
      setBaixando("");
    }
  }

  // Qualquer mudança depois da prévia a deixa desatualizada: salvar exige conferir de novo.
  function mudar(alteracao) {
    setForm((current) => ({ ...current, ...alteracao(current) }));
    setErro("");
    if (previa) setDesatualizada(true);
  }

  function atualizar(event) {
    const { name, value } = event.target;
    mudar(() => ({ [name]: value }));
  }

  // Envia o pedido (prévia ou gravação) com cancelamento.
  async function enviar(tipo, corpo) {
    if (pedido.current) return null;
    const controller = new AbortController();
    pedido.current = controller;
    setGerando(tipo);
    setErro("");
    setAviso(null);
    try {
      const url = tipo === "previa" ? "/relatorios/previa" : "/relatorios";
      const { data } = await api.post(url, corpo, { signal: controller.signal });
      return controller.signal.aborted ? null : data;
    } catch (error) {
      if (!controller.signal.aborted) throw error;
      return null;
    } finally {
      if (pedido.current === controller) {
        pedido.current = null;
        setGerando("");
      }
    }
  }

  // POST /relatorios/previa: calcula sem gravar no histórico.
  async function verPrevia(escolhas) {
    const corpo = corpoDoPedido(escolhas);
    const data = await enviar("previa", corpo);
    if (!data) return false;
    setForm(escolhas);
    setPrevia({ dados: data, corpo });
    setDesatualizada(false);
    setPersonalizando(false);
    return true;
  }

  // Valida o formulário e mostra a prévia.
  async function gerarPrevia(event) {
    event.preventDefault();
    const problema = validarFormulario(form);
    setAviso(null);
    if (problema) {
      setErro(problema);
      return;
    }
    try {
      await verPrevia(form);
    } catch (error) {
      setErro(mensagemDeErro(error, "Não foi possível montar a prévia do relatório."));
    }
  }

  // POST /relatorios com o mesmo pedido da prévia conferida; abre o relatório salvo.
  async function salvar() {
    if (!previa || desatualizada) return;
    try {
      const data = await enviar("salvar", previa.corpo);
      if (!data) return;
      setRelatorio(data);
      setPrevia(null);
      setAviso({
        tipo: "success",
        texto: `Relatório nº ${data.id} salvo no histórico. Agora você pode baixar o PDF ou o Excel.`,
      });
      navigate(`/relatorios/${data.id}`);
    } catch (error) {
      setErro(mensagemDeErro(error, "Não foi possível salvar o relatório."));
    }
  }

  function descartarPrevia() {
    setPrevia(null);
    setDesatualizada(false);
    setAviso({ tipo: "warning", texto: "Prévia descartada. Nada foi salvo no histórico." });
  }

  function cancelar() {
    if (pedido.current) {
      pedido.current.abort();
      pedido.current = null;
      setGerando("");
      setAviso({
        tipo: "warning",
        texto: "Geração cancelada. Ajuste os filtros e gere de novo quando quiser.",
      });
      return;
    }
    setForm(formularioVazio());
    setRelatorio(null);
    setPrevia(null);
    setDesatualizada(false);
    setErro("");
    setAviso(null);
    if (id) navigate("/relatorios");
  }

  // Personalizar um relatório salvo monta outra prévia a partir das escolhas dele.
  async function personalizar(escolhas) {
    const base = formularioDoRelatorio(relatorio);
    return verPrevia({
      ...base,
      projetoIds: escolhas.projetoIds,
      clienteIds: [],
      blocos: escolhas.blocos,
    });
  }

  const ocupado = Boolean(gerando) || carregando;
  const temProjetos = form.blocos.includes("PROJETOS");
  const temClientes = form.blocos.includes("CLIENTES");

  return (
    <section className="content-panel dashboard-page report-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Dados</span>
          <div className="dashboard-title-row">
            <h1>Relatórios</h1>
            <RelatoriosHelp />
          </div>
        </div>
        <AcoesPagina
          onRefresh={() => {
            carregarOpcoes();
            if (id) carregarRelatorio(id);
          }}
          loading={ocupado}
        />
      </header>
      <AbasRelatorios />

      <form className="dashboard-overview report-form" onSubmit={gerarPrevia} noValidate>
        <div className="dashboard-filters report-filters">
          <div className="field report-projects">
            <span id="relatorio-projetos-rotulo">Projetos ou clientes</span>
            <SelecaoEscopoRelatorio
              projetos={projetos}
              clientes={clientes}
              form={form}
              onChange={(escopo) => mudar(() => escopo)}
              disabled={ocupado || Boolean(opcoesErro)}
            />
          </div>
          <fieldset className="dashboard-period" disabled={ocupado}>
            <legend>Período</legend>
            <div>
              <label className="field">
                <span>Data inicial</span>
                <input
                  type="date"
                  name="dataInicio"
                  value={form.dataInicio}
                  max={form.dataFim || "9999-12-31"}
                  onChange={atualizar}
                />
              </label>
              <label className="field">
                <span>Data final</span>
                <input
                  type="date"
                  name="dataFim"
                  value={form.dataFim}
                  min={form.dataInicio || undefined}
                  max="9999-12-31"
                  onChange={atualizar}
                />
              </label>
            </div>
          </fieldset>
          <fieldset className="report-blocks" disabled={ocupado}>
            <legend>Blocos do relatório</legend>
            <div>
              {BLOCOS.map((bloco) => (
                <label className="tasks-check report-block" key={bloco.key}>
                  <input
                    type="checkbox"
                    checked={form.blocos.includes(bloco.key)}
                    onChange={() =>
                      mudar((current) => ({
                        blocos: alternar(
                          current.blocos,
                          bloco.key,
                          BLOCOS.map((item) => item.key),
                        ),
                      }))
                    }
                  />
                  <span>
                    <strong>{bloco.label}</strong>
                    <small>{bloco.hint}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <details className="report-options">
            <summary>
              <SlidersHorizontal size={16} aria-hidden="true" />
              Personalizar conteúdo
              <small>Título, observações, filtros extras, ordenação e colunas</small>
            </summary>
            <fieldset className="report-options-grid" disabled={ocupado}>
              <label className="field report-option-wide">
                <span>Título do relatório (opcional)</span>
                <input
                  name="titulo"
                  value={form.titulo}
                  maxLength={120}
                  placeholder="Ex.: Fechamento de outubro — Cliente A"
                  onChange={atualizar}
                />
              </label>
              <label className="field report-option-wide">
                <span>Observações (opcional, saem no PDF e no Excel)</span>
                <textarea
                  name="observacoes"
                  value={form.observacoes}
                  maxLength={1000}
                  rows={3}
                  placeholder="Ex.: Valores sujeitos à aprovação das horas pendentes."
                  onChange={atualizar}
                />
              </label>
              <label className="field">
                <span>Equipe</span>
                <select name="equipe" value={form.equipe} onChange={atualizar}>
                  <option value="">Todas as equipes</option>
                  {equipes.map((equipe) => (
                    <option key={equipe} value={equipe}>
                      {equipe}
                    </option>
                  ))}
                </select>
              </label>
              <div className="field">
                <span>Colaborador</span>
                <SelecaoComBusca
                  name="colaboradorId"
                  value={form.colaboradorId}
                  onChange={atualizar}
                  options={[
                    { value: "", label: "Todos os colaboradores" },
                    ...colaboradores.map((colaborador) => ({
                      value: String(colaborador.id),
                      label: colaborador.nomeCompleto,
                    })),
                  ]}
                />
              </div>
              <label className="field">
                <span>Status do projeto</span>
                <select name="statusProjeto" value={form.statusProjeto} onChange={atualizar}>
                  <option value="">Todos os status</option>
                  {projectStatusOptions.map((opcao) => (
                    <option key={opcao.value} value={opcao.value}>
                      {opcao.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Ordenar projetos e clientes por</span>
                <select name="ordenacao" value={form.ordenacao} onChange={atualizar}>
                  {ORDENACOES.map((opcao) => (
                    <option key={opcao.value} value={opcao.value}>
                      {opcao.label}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="report-option-checks report-option-wide">
                <legend>Status das horas que entram</legend>
                <div>
                  {STATUS_HORAS.map((status) => (
                    <label className="tasks-check" key={status.value}>
                      <input
                        type="checkbox"
                        aria-label={`Horas: ${status.label}`}
                        checked={form.statusApontamentos.includes(status.value)}
                        onChange={() =>
                          mudar((current) => ({
                            statusApontamentos: alternar(
                              current.statusApontamentos,
                              status.value,
                              TODOS_STATUS,
                            ),
                          }))
                        }
                      />
                      <span>{status.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="report-option-checks report-option-wide" disabled={!temProjetos}>
                <legend>
                  Colunas da tabela de projetos
                  {!temProjetos && " (marque o bloco Projetos para escolher)"}
                </legend>
                <div>
                  {COLUNAS_PROJETOS.map((coluna) => (
                    <label className="tasks-check" key={coluna.value}>
                      <input
                        type="checkbox"
                        aria-label={`Coluna: ${coluna.label}`}
                        checked={form.colunasProjetos.includes(coluna.value)}
                        onChange={() =>
                          mudar((current) => ({
                            colunasProjetos: alternar(
                              current.colunasProjetos,
                              coluna.value,
                              TODAS_COLUNAS,
                            ),
                          }))
                        }
                      />
                      <span>{coluna.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="report-option-checks report-option-wide" disabled={!temClientes}>
                <legend>
                  Colunas da tabela de clientes
                  {!temClientes && " (marque o bloco Clientes para escolher)"}
                </legend>
                <div>
                  {COLUNAS_CLIENTES.map((coluna) => (
                    <label className="tasks-check" key={coluna.value}>
                      <input
                        type="checkbox"
                        aria-label={`Coluna de clientes: ${coluna.label}`}
                        checked={(form.colunasClientes ?? TODAS_COLUNAS_CLIENTES).includes(
                          coluna.value,
                        )}
                        onChange={() =>
                          mudar((current) => ({
                            colunasClientes: alternar(
                              current.colunasClientes ?? TODAS_COLUNAS_CLIENTES,
                              coluna.value,
                              TODAS_COLUNAS_CLIENTES,
                            ),
                          }))
                        }
                      />
                      <span>{coluna.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </fieldset>
          </details>

          <div className="dashboard-filter-actions">
            <button type="submit" className="primary-button" disabled={ocupado}>
              <Eye size={16} aria-hidden="true" />
              {gerando === "previa" ? "Montando prévia…" : "Ver prévia"}
            </button>
            <button type="button" className="secondary-button" onClick={cancelar}>
              <X size={16} aria-hidden="true" />
              Cancelar
            </button>
          </div>
        </div>
        <p className="dashboard-scope" role="status">
          {gerando === "previa"
            ? "Montando a prévia com os dados atuais…"
            : gerando === "salvar"
              ? "Salvando o relatório e gravando uma cópia dos dados…"
              : "Escolha o recorte e os blocos e clique em Ver prévia. Nada vai para o histórico até você conferir e clicar em Salvar no histórico."}
        </p>
        {opcoesErro && (
          <div className="feedback error" role="alert">
            {opcoesErro}
          </div>
        )}
        {erro && (
          <div className="feedback error" role="alert">
            {erro}
          </div>
        )}
        {aviso && (
          <div className={`feedback ${aviso.tipo}`} role="status">
            {aviso.texto}
          </div>
        )}
      </form>

      {carregando && (
        <p className="dashboard-scope" role="status">
          Abrindo o relatório…
        </p>
      )}
      {!carregando && previa && (
        <>
          <div
            className={`feedback ${desatualizada ? "error" : "warning"} report-draft-notice`}
            role="status"
          >
            {desatualizada
              ? "Você mudou as escolhas depois desta prévia. Clique em Ver prévia para conferir de novo antes de salvar."
              : "Esta é só uma prévia: ainda não está no histórico. Confira os números e clique em Salvar no histórico."}
          </div>
          <div className="report-preview-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={Boolean(gerando)}
              onClick={descartarPrevia}
            >
              Descartar prévia
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={Boolean(gerando) || desatualizada}
              onClick={salvar}
            >
              <Save size={16} aria-hidden="true" />
              {gerando === "salvar" ? "Salvando…" : "Salvar no histórico"}
            </button>
          </div>
          <RelatorioPrevia relatorio={previa.dados} />
        </>
      )}
      {!carregando && !previa && relatorio && (
        <>
          <div className="report-preview-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={Boolean(gerando)}
              onClick={() => {
                setForm(formularioDoRelatorio(relatorio));
                setAviso({
                  tipo: "warning",
                  texto: `As escolhas do relatório nº ${relatorio.id} foram copiadas para o formulário. Ajuste e clique em Ver prévia.`,
                });
              }}
            >
              Usar como modelo
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={Boolean(gerando)}
              onClick={() => setPersonalizando(true)}
            >
              Personalizar relatório
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => baixar("pdf")}
              disabled={Boolean(gerando) || Boolean(baixando)}
            >
              <FileDown size={16} aria-hidden="true" />
              {baixando === "pdf" ? "Gerando PDF…" : "Baixar PDF"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => baixar("xlsx")}
              disabled={Boolean(gerando) || Boolean(baixando)}
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              {baixando === "xlsx" ? "Gerando Excel…" : "Baixar Excel"}
            </button>
          </div>
          {retornoArquivo && (
            <div
              className={`feedback ${retornoArquivo.tipo} report-download-feedback`}
              role={retornoArquivo.tipo === "error" ? "alert" : "status"}
            >
              {retornoArquivo.texto}
            </div>
          )}
          <RelatorioPrevia relatorio={relatorio} />
        </>
      )}
      {personalizando && relatorio && (
        <DialogoPersonalizacaoRelatorio
          relatorio={relatorio}
          onClose={() => setPersonalizando(false)}
          onApply={personalizar}
        />
      )}
    </section>
  );
}
