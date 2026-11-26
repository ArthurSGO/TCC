/**
 * Tela genérica de cadastro, usada por Clientes, Colaboradores, Remuneração, Projetos e
 * Apontamento de Horas. O que muda entre elas (endpoint, campos, colunas) vem de
 * config/cadastros.jsx. Formulário de cadastro/edição no topo e tabela com busca e filtro embaixo.
 */

import { DialogoExclusaoProjeto } from "../components/projetos/DialogoExclusaoProjeto.jsx";
import { AjudaCadastro } from "../components/cadastro/AjudaCadastro.jsx";
import { TabelaCadastro } from "../components/cadastro/TabelaCadastro.jsx";
import { DialogoConfirmacao } from "../components/comum/DialogoConfirmacao.jsx";
import { ITENS_POR_PAGINA, usePaginacao } from "../components/comum/PaginacaoTabela.jsx";
import { HistoricoApontamentos } from "../components/apontamentos/HistoricoApontamentos.jsx";
import { useSearchParams } from "react-router-dom";
import React from "react";
import { useAutenticacao } from "../autenticacao/AutenticacaoContext.jsx";
import { podeVerSalarios } from "../autenticacao/perfis.js";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  Building2,
  UserRound,
  Check,
  Clock3,
  History,
  Plus,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { api } from "../api/conexao.js";
import { FinanceiroColaborador } from "../components/financeiro/FinanceiroColaborador.jsx";
import { EquipeProjeto } from "../components/projetos/EquipeProjeto.jsx";
import { AcoesPagina } from "../components/comum/AcoesPagina.jsx";
import { BonificacaoPapeis } from "../components/financeiro/BonificacaoPapeis.jsx";
import { useValorMaisRecente, useEscopoRequisicao } from "../hooks/useEscopoRequisicao.js";
import { EquipeInicialProjeto } from "../components/projetos/EquipeInicialProjeto.jsx";
import { temNomeESobrenome } from "../utils/formatosCadastro.js";
import { CampoCadastro } from "../components/cadastro/CampoCadastro.jsx";
import {
  PROJETO_FINALIZADO,
  buildPayload,
  getInitialForm,
  toInputDate,
} from "../utils/formularioCadastro.js";

// Componente da tela; config = item de cadastros.jsx do cadastro aberto.
export function CadastroPage({ config }) {
  const user = useAutenticacao()?.user;
  // O financeiro do colaborador (vigências e valor/hora) só para Administrador e
  // Financeiro; o Gestor vê o cadastro sem ele.
  const gerenciaFinanceiro = Boolean(config.financeManager) && podeVerSalarios(user);
  const requestScope = useEscopoRequisicao(config);
  const [deletingProject, setDeletingProject] = useState(null);
  const [confirmingRecord, setConfirmingRecord] = useState(null);
  // Estado anterior do projeto (Cancelado ou Encerrado) enquanto a reativação aguarda confirmação.
  const [reativacaoPendente, setReativacaoPendente] = useState(null);
  const [activeTab, setActiveTab] = useState("lancamentos");
  const [historyVersion, setHistoryVersion] = useState(0);
  const isClient = config.key === "clientes";
  const isApontamentos = config.key === "apontamentos";
  const [query] = useSearchParams();
  const handledNavigation = useRef("");
  const detailRegion = useRef(null);
  const [clientKind, setClientKind] = useState("PJ");
  const [formOpen, setFormOpen] = useState(false);
  const clientDrafts = useRef({});
  const formRegion = useRef(null);
  const errorRegion = useRef(null);
  const [rolarParaErro, setRolarParaErro] = useState(0);
  // Depois que o aviso aparece (e o diálogo devolve o foco ao botão da tabela), leva a tela até ele.
  useEffect(() => {
    if (!rolarParaErro) return undefined;
    const espera = setTimeout(
      () => errorRegion.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
      50,
    );
    return () => clearTimeout(espera);
  }, [rolarParaErro]);
  const formFields = useMemo(
    () => (isClient && clientKind === "PF" ? config.personFields(config.fields) : config.fields),
    [config, isClient, clientKind],
  );
  const formSections =
    isClient && clientKind === "PF"
      ? ["Dados pessoais", "Contato", "Endereço"]
      : config.formSections;
  const [records, setRecords] = useState([]);
  const paginacaoLocal = usePaginacao(records);
  // Com config.paginacaoServidor, records guarda só a página atual e o total vem da API.
  const [paginaServidor, setPaginaServidor] = useState(1);
  const [totalServidor, setTotalServidor] = useState(0);
  const paginaServidorAtual = useValorMaisRecente(paginaServidor);
  const paginacaoRegistros = config.paginacaoServidor
    ? {
        pagina: paginaServidor,
        setPagina: setPaginaServidor,
        totalItens: totalServidor,
        totalPaginas: Math.max(1, Math.ceil(totalServidor / ITENS_POR_PAGINA)),
        itensPaginados: records,
        inicio: totalServidor ? (paginaServidor - 1) * ITENS_POR_PAGINA + 1 : 0,
        fim: (paginaServidor - 1) * ITENS_POR_PAGINA + records.length,
      }
    : paginacaoLocal;
  const [clientes, setClientes] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [tarefas, setTarefas] = useState([]);
  const [loadingTarefas, setLoadingTarefas] = useState(false);
  const [taskLoadError, setTaskLoadError] = useState("");
  const [taskLoadVersion, setTaskLoadVersion] = useState(0);
  const [colaboradores, setColaboradores] = useState([]);
  const [catalog, setCatalog] = useState({ cargos: [], niveisRemuneracao: [], departamentos: [] });
  const [optionErrors, setOptionErrors] = useState({});
  const [loadingOptions, setLoadingOptions] = useState({});
  const [filters, setFilters] = useState({ busca: "", status: "" });
  const currentFilters = useValorMaisRecente(filters);
  // Trocar a busca ou o status volta para a primeira página.
  const mudarFiltro = (campo, valor) => {
    setPaginaServidor(1);
    setFilters((current) => ({ ...current, [campo]: valor }));
  };
  const [formData, setFormData] = useState(() => getInitialForm(config.fields));
  const [editingId, setEditingId] = useState(null);
  const [originalRecord, setOriginalRecord] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [initialTeam, setInitialTeam] = useState([]);
  const [consultingCnpj, setConsultingCnpj] = useState(false);
  const [consultingCep, setConsultingCep] = useState(false);
  const [cepFeedback, setCepFeedback] = useState("");
  const cepRequest = useRef(null);
  const cnpjRequest = useRef(null);
  useEffect(
    () => () => {
      cnpjRequest.current?.abort();
      cepRequest.current?.abort();
    },
    [config],
  );

  const isEditing = Boolean(editingId);

  useEffect(() => {
    setTarefas([]);
    setTaskLoadError("");
    if (config.key !== "apontamentos" || !formData.projetoId) {
      setLoadingTarefas(false);
      return;
    }
    const controller = new AbortController();
    setLoadingTarefas(true);
    api
      .get("/tarefas", { params: { projetoId: formData.projetoId }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setTarefas(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setTaskLoadError(
            err.response?.data?.message || "Não foi possível carregar as tarefas do projeto.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTarefas(false);
      });
    return () => controller.abort();
  }, [config.key, formData.projetoId, taskLoadVersion]);

  const visibleFields = useMemo(
    () => formFields.filter((field) => !field.hiddenOnCreate || isEditing),
    [formFields, isEditing],
  );

  // GET da listagem (config.endpoint) com a busca e o filtro de status.
  const loadRecords = useCallback(async () => {
    const request = requestScope.begin("records");
    setLoading(true);
    setError("");

    try {
      const { data: resposta } = await api.get(config.endpoint, {
        signal: request.signal,
        params: {
          busca: currentFilters.current.busca || undefined,
          status: currentFilters.current.status || undefined,
          ...(config.paginacaoServidor
            ? { pagina: paginaServidorAtual.current, porPagina: ITENS_POR_PAGINA }
            : {}),
        },
      });

      if (!request.isCurrent()) return;
      const data = config.paginacaoServidor ? resposta.itens : resposta;
      if (config.paginacaoServidor) {
        setTotalServidor(resposta.total);
        // Página que deixou de existir (ex.: excluído o último item dela): vai para a última.
        const ultima = Math.max(1, Math.ceil(resposta.total / ITENS_POR_PAGINA));
        if (resposta.pagina > ultima) setPaginaServidor(ultima);
      }
      setRecords(data);
      setSelectedRecord((current) => {
        if (!current || (!config.teamManager && !gerenciaFinanceiro)) {
          return current;
        }

        return data.find((record) => record.id === current.id) || null;
      });
    } catch (requestError) {
      if (request.isCurrent())
        setError(requestError.response?.data?.message || "Não foi possível carregar os dados.");
    } finally {
      if (request.isCurrent()) setLoading(false);
    }
  }, [
    config.endpoint,
    config.teamManager,
    gerenciaFinanceiro,
    config.paginacaoServidor,
    currentFilters,
    paginaServidorAtual,
    requestScope,
  ]);

  // Listas para os campos de seleção (clientes, projetos, colaboradores e opções de
  // cadastro).
  const loadClientes = useCallback(async () => {
    if (!config.loadClientes) {
      return;
    }

    const request = requestScope.begin("clientes");
    setLoadingOptions((current) => ({ ...current, clientes: true }));
    setOptionErrors((current) => ({ ...current, clientes: "" }));
    try {
      const { data } = await api.get("/clientes", {
        params: { status: "ATIVO" },
        signal: request.signal,
      });

      if (!request.isCurrent()) return;
      setClientes(data);
    } catch {
      if (!request.isCurrent()) return;
      setClientes([]);
      setOptionErrors((current) => ({
        ...current,
        clientes: "Não foi possível carregar os clientes.",
      }));
    } finally {
      if (request.isCurrent()) setLoadingOptions((current) => ({ ...current, clientes: false }));
    }
  }, [config.loadClientes, requestScope]);

  const loadProjetos = useCallback(async () => {
    if (!config.loadProjetos) {
      return;
    }

    const request = requestScope.begin("projetos");
    setLoadingOptions((current) => ({ ...current, projetos: true }));
    setOptionErrors((current) => ({ ...current, projetos: "" }));
    try {
      const { data } = await api.get("/projetos", {
        params: { status: "ATIVO" },
        signal: request.signal,
      });
      if (!request.isCurrent()) return;
      setProjetos(data);
    } catch {
      if (!request.isCurrent()) return;
      setProjetos([]);
      setOptionErrors((current) => ({
        ...current,
        projetos: "Não foi possível carregar os projetos.",
      }));
    } finally {
      if (request.isCurrent()) setLoadingOptions((current) => ({ ...current, projetos: false }));
    }
  }, [config.loadProjetos, requestScope]);

  const loadColaboradores = useCallback(async () => {
    if (!config.loadColaboradores) {
      return;
    }

    const request = requestScope.begin("colaboradores");
    setLoadingOptions((current) => ({ ...current, colaboradores: true }));
    setOptionErrors((current) => ({ ...current, colaboradores: "" }));
    try {
      const { data } = await api.get("/colaboradores", {
        params: { status: "ATIVO" },
        signal: request.signal,
      });
      if (!request.isCurrent()) return;
      setColaboradores(data);
    } catch {
      if (!request.isCurrent()) return;
      setColaboradores([]);
      setOptionErrors((current) => ({
        ...current,
        colaboradores: "Não foi possível carregar os colaboradores.",
      }));
    } finally {
      if (request.isCurrent())
        setLoadingOptions((current) => ({ ...current, colaboradores: false }));
    }
  }, [config.loadColaboradores, requestScope]);

  const loadCatalog = useCallback(async () => {
    if (!config.fields.some((field) => field.type === "catalog-select")) return;
    const request = requestScope.begin("catalog");
    setLoadingOptions((current) => ({ ...current, catalog: true }));
    setOptionErrors((current) => ({ ...current, catalog: "" }));
    try {
      const { data } = await api.get("/opcoes-cadastro", { signal: request.signal });
      if (!request.isCurrent()) return;
      setCatalog(data);
    } catch {
      if (!request.isCurrent()) return;
      setOptionErrors((current) => ({
        ...current,
        catalog: "Não foi possível carregar as opções de cadastro.",
      }));
    } finally {
      if (request.isCurrent()) setLoadingOptions((current) => ({ ...current, catalog: false }));
    }
  }, [config.fields, requestScope]);

  useEffect(() => {
    setFormData(getInitialForm(config.fields));
    setFormOpen(false);
    setClientKind("PJ");
    clientDrafts.current = {};
    setEditingId(null);
    setOriginalRecord(null);
    setFieldErrors({});
    setMessage("");
    setError("");
    setFilters({ busca: "", status: "" });
    setDeletingProject(null);
    setConfirmingRecord(null);
    setReativacaoPendente(null);
    setActiveTab("lancamentos");
    setHistoryVersion(0);
    setSelectedRecord(null);
    setSaving(false);
    setRecords([]);
    setPaginaServidor(1);
    setTotalServidor(0);
    setClientes([]);
    setProjetos([]);
    setColaboradores([]);
    setCatalog({ cargos: [], niveisRemuneracao: [], departamentos: [] });
    setInitialTeam([]);
    setConsultingCnpj(false);
    setConsultingCep(false);
    setCepFeedback("");
    setOptionErrors({});
    setLoadingOptions({});
  }, [config]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, filters.busca, filters.status, paginaServidor]);

  useEffect(() => {
    loadClientes();
    loadProjetos();
    loadColaboradores();
    loadCatalog();
  }, [loadClientes, loadProjetos, loadColaboradores, loadCatalog]);

  function cancelCepLookup() {
    cepRequest.current?.abort();
    setConsultingCep(false);
    setCepFeedback("");
  }

  // Ao completar o CEP, busca o endereço (GET /clientes/cep/:cep) e preenche o
  // formulário.
  async function handleCepChange(value) {
    cancelCepLookup();
    const cep = value.replace(/\D/g, "");
    if (cep.length !== 8) return;
    const controller = new AbortController();
    cepRequest.current = controller;
    const previous = { ...formData };
    setConsultingCep(true);
    setCepFeedback("Consultando CEP…");
    try {
      const { data } = await api.get(`/clientes/cep/${cep}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setFormData((current) => {
        if (String(current.cep || "").replace(/\D/g, "") !== cep) return current;
        const next = { ...current };
        for (const name of ["logradouro", "bairro", "cidade", "estado"]) {
          // Preserve o que o usuário digitou enquanto a consulta estava em andamento.
          if (current[name] === previous[name]) next[name] = data[name] || "";
        }
        return next;
      });
      setCepFeedback("");
    } catch (requestError) {
      if (!controller.signal.aborted)
        setCepFeedback(
          requestError.response?.data?.message ||
            "Não foi possível consultar o CEP. Preencha o endereço manualmente.",
        );
    } finally {
      if (cepRequest.current === controller && !controller.signal.aborted) setConsultingCep(false);
    }
  }

  function resetForm() {
    requestScope.cancel("mutation");
    setSaving(false);
    setInitialTeam([]);
    cancelCepLookup();
    cnpjRequest.current?.abort();
    setConsultingCnpj(false);
    setFormData(getInitialForm(formFields));
    setFormOpen(false);
    clientDrafts.current = {};
    setEditingId(null);
    setOriginalRecord(null);
    setFieldErrors({});
    setMessage("");
    setError("");
  }

  function chooseClientKind(kind) {
    requestScope.cancel("mutation");
    setSaving(false);
    cancelCepLookup();
    cnpjRequest.current?.abort();
    setConsultingCnpj(false);
    if (formOpen && !isEditing) clientDrafts.current[clientKind] = formData;
    const fields = kind === "PF" ? config.personFields(config.fields) : config.fields;
    setFormData(clientDrafts.current[kind] || getInitialForm(fields));
    setClientKind(kind);
    setFormOpen(true);
    setEditingId(null);
    setOriginalRecord(null);
    setFieldErrors({});
    setMessage("");
    setError("");
  }

  // Abre o painel inferior (Financeiro ou Equipe) e ancora a rolagem até ele.
  function openDetailSection(record) {
    setSelectedRecord(record);
    requestAnimationFrame(() =>
      detailRegion.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  // Abre o registro no formulário para edição e ancora o usuário no topo do formulário.
  function handleEdit(record) {
    requestScope.cancel("mutation");
    setSaving(false);
    setInitialTeam([]);
    cancelCepLookup();
    cnpjRequest.current?.abort();
    setConsultingCnpj(false);
    if (isApontamentos) {
      setActiveTab("lancamentos");
    }
    const kind = record.tipoPessoa || "PJ";
    const fields = isClient && kind === "PF" ? config.personFields(config.fields) : config.fields;
    if (isClient) {
      setClientKind(kind);
      setFormOpen(true);
      clientDrafts.current = {};
    }
    const nextForm = getInitialForm(fields, true);

    fields.forEach((field) => {
      if (field.type === "date") {
        nextForm[field.name] = toInputDate(record[field.name]);
        return;
      }

      const value = record[field.name] ?? field.defaultValue ?? "";
      const formatter = field.formatInitial || field.format;
      nextForm[field.name] = formatter ? formatter(value) : value;
    });

    setFormData(nextForm);
    setEditingId(record.id);
    setOriginalRecord(record);
    setFieldErrors({});
    setMessage("");
    setError("");
    requestAnimationFrame(() =>
      formRegion.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  // Confere os campos obrigatórios, monta o payload e envia POST (novo) ou
  // PUT (edição). Erros de validação da API aparecem campo a campo; os demais, no topo.
  async function handleSubmit(event, { reativacaoConfirmada = false } = {}) {
    event?.preventDefault();
    if (
      saving ||
      Object.values(loadingOptions).some(Boolean) ||
      Object.values(optionErrors).some(Boolean) ||
      loadingTarefas ||
      taskLoadError
    )
      return;
    const missing = {};
    for (const field of visibleFields) {
      const value = String(formData[field.name] ?? "").trim();
      if ((field.required || (field.requiredOnCreate && !isEditing)) && !value) {
        const isSelectField = [
          "cliente",
          "projeto",
          "colaborador",
          "catalog-select",
          "select",
        ].includes(field.type);
        missing[field.name] =
          `${isSelectField ? "Selecione" : "Informe"} ${field.label.toLocaleLowerCase("pt-BR")}.`;
      } else if ((field.noNumbers || field.requireFullName) && /\p{N}/u.test(value)) {
        missing[field.name] = "Nome não pode conter números.";
      } else if (field.requireFullName && value && !temNomeESobrenome(value)) {
        missing[field.name] = "Informe no mínimo um nome e sobrenome.";
      }
    }
    setFieldErrors(missing);
    if (Object.keys(missing).length) {
      setError("Confira os campos obrigatórios indicados no formulário.");
      document.getElementById(Object.keys(missing)[0])?.focus();
      return;
    }
    if (
      config.teamManager &&
      !isEditing &&
      formData.dataInicio &&
      initialTeam.some((member) => member.dataEntrada && member.dataEntrada < formData.dataInicio)
    ) {
      setError(
        "A data de entrada do colaborador não pode ser anterior à data de início do projeto.",
      );
      return;
    }
    // Projeto cancelado ou encerrado só volta para Ativo depois da confirmação.
    if (
      config.teamManager &&
      isEditing &&
      formData.status === "ATIVO" &&
      PROJETO_FINALIZADO[originalRecord?.status] &&
      !reativacaoConfirmada
    ) {
      setReativacaoPendente(originalRecord.status);
      return;
    }
    const request = requestScope.begin("mutation");
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = buildPayload(formFields, formData, isEditing, originalRecord);
      if (reativacaoConfirmada) payload.confirmarReativacao = true;

      if (isEditing && Object.keys(payload).length === 0) {
        setMessage("Nenhuma alteração para salvar.");
        return;
      }

      if (isClient && !isEditing) payload.tipoPessoa = clientKind;
      if (config.teamManager && !isEditing) payload.equipeInicial = initialTeam;

      if (isEditing) {
        await api.put(`${config.endpoint}/${editingId}`, payload);
      } else {
        await api.post(config.endpoint, payload);
      }

      if (!request.isCurrent()) return;
      if (isEditing && isApontamentos) {
        setHistoryVersion((value) => value + 1);
      }
      resetForm();
      setMessage(`${config.singular} ${isEditing ? "atualizado" : "cadastrado"} com sucesso.`);
      await loadRecords();
      await loadClientes();
    } catch (requestError) {
      if (!request.isCurrent()) return;
      const response = requestError.response?.data;
      // O projeto foi cancelado ou encerrado por outra pessoa enquanto era editado: pede a
      // mesma confirmação em vez de só mostrar o erro.
      if (response?.details?.codigo === "REATIVACAO_SEM_CONFIRMACAO") {
        setReativacaoPendente(response.details.statusAnterior);
        return;
      }
      if (Array.isArray(response?.errors)) {
        const apiFieldErrors = {};
        for (const issue of response.errors) {
          const fieldName = String(issue.path || "").split(".")[0];
          if (fieldName && !apiFieldErrors[fieldName]) {
            apiFieldErrors[fieldName] = issue.message;
          }
        }
        if (Object.keys(apiFieldErrors).length) setFieldErrors(apiFieldErrors);
      }
      const validationMessage = response?.errors?.[0]?.message;
      setError(validationMessage || response?.message || "Não foi possível salvar o registro.");
    } finally {
      if (request.isCurrent()) setSaving(false);
    }
  }

  // Consultar CNPJ (GET /clientes/cnpj/:cnpj) e preencher os dados da empresa.
  async function handleCnpjLookup() {
    const cnpj = (formData.cnpj || "").toUpperCase().replace(/[./\-\s]/g, "");
    if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj)) {
      setError("Informe um CNPJ completo para consultar.");
      return;
    }
    const controller = new AbortController();
    cnpjRequest.current?.abort();
    cnpjRequest.current = controller;
    setConsultingCnpj(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.get(`/clientes/cnpj/${cnpj}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setFormData((current) => {
        const next = { ...current };
        config.fields.forEach((field) => {
          if (
            data[field.name] !== undefined &&
            data[field.name] !== null &&
            data[field.name] !== ""
          ) {
            next[field.name] = field.format ? field.format(data[field.name]) : data[field.name];
          }
        });
        return next;
      });
      setMessage("Dados da empresa preenchidos. Confira as informações antes de salvar.");
    } catch (requestError) {
      if (!controller.signal.aborted)
        setError(
          requestError.response?.data?.errors?.[0]?.message ||
            requestError.response?.data?.message ||
            "Não foi possível consultar o CNPJ. Preencha os dados manualmente.",
        );
    } finally {
      if (cnpjRequest.current === controller) setConsultingCnpj(false);
    }
  }

  // Solicita confirmação em modal antes de excluir/inativar.
  function handleInactivate(record) {
    setConfirmingRecord(record);
  }

  // Excluir/Inativar/Ativar após confirmação no modal (DELETE ou PUT na API).
  async function executeInactivate() {
    const record = confirmingRecord;
    if (!record) return;
    setConfirmingRecord(null);
    const deleting = config.deleteMode === "delete";
    const reactivating = !deleting && !config.teamManager && record.status === "INATIVO";

    const request = requestScope.begin("mutation");
    setError("");
    setMessage("");

    try {
      if (reactivating) {
        await api.put(`${config.endpoint}/${record.id}`, { status: "ATIVO" });
      } else {
        await api.delete(`${config.endpoint}/${record.id}`);
      }
      if (!request.isCurrent()) return;
      if (editingId === record.id) resetForm();
      if (isApontamentos) {
        setHistoryVersion((value) => value + 1);
      }
      setMessage(
        `${config.singular} ${
          deleting ? "excluído" : reactivating ? "ativado" : config.inactivatedLabel || "inativado"
        } com sucesso.`,
      );
      await loadRecords();
      await loadClientes();
    } catch (requestError) {
      if (!request.isCurrent()) return;
      setError(
        requestError.response?.data?.message ||
          (reactivating
            ? "Não foi possível ativar o registro."
            : "Não foi possível remover o registro."),
      );
      // A ação foi clicada na tabela, longe do aviso: sobe a tela até ele (ex.: apontamento
      // faturado não pode ser excluído).
      setRolarParaErro((valor) => valor + 1);
    }
  }

  // Desenha cada tipo de campo (texto, número, data, seleção, CEP, CNPJ...).
  const contextoCampo = {
    formData,
    setFormData,
    isEditing,
    fieldErrors,
    setFieldErrors,
    consultingCnpj,
    saving,
    isClient,
    handleCepChange,
    config,
    handleCnpjLookup,
    cepFeedback,
    consultingCep,
    catalog,
    originalRecord,
    loadingOptions,
    optionErrors,
    clientes,
    projetos,
    tarefas,
    loadingTarefas,
    taskLoadError,
    colaboradores,
  };
  const renderField = (field) => <CampoCadastro field={field} contexto={contextoCampo} />;

  // Link vindo do Dashboard Geral com uma pendência: `?equipe=<projeto>&colaborador=<id>&data=`
  // ou `?financeiro=<colaborador>&data=`. Só vale para o registro que o link abriu.
  function pendenciaDoLink(acao, record) {
    const data = query.get("data");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? "") || query.get(acao) !== String(record.id))
      return null;
    return { data, colaboradorId: acao === "equipe" ? query.get("colaborador") : record.id };
  }

  useEffect(() => {
    const action = query.has("editar")
      ? "editar"
      : gerenciaFinanceiro && query.has("financeiro")
        ? "financeiro"
        : config.teamManager && query.has("equipe")
          ? "equipe"
          : null;
    if (!action) return;
    const target = query.get(action);
    const key = `${config.key}:${action}:${target}`;
    if (handledNavigation.current === key) return;
    const record = records.find((row) => String(row.id) === target);
    if (!record && config.paginacaoServidor && action === "editar") {
      // O registro pode estar em outra página: busca direto pelo id.
      handledNavigation.current = key;
      api
        .get(`${config.endpoint}/${encodeURIComponent(target)}`)
        .then(({ data }) => handleEdit(data))
        .catch((requestError) =>
          setError(
            requestError.response?.data?.message || "Não foi possível abrir o registro indicado.",
          ),
        );
      return;
    }
    if (!record) return;
    handledNavigation.current = key;
    if (action === "editar") handleEdit(record);
    else {
      setSelectedRecord(record);
      requestAnimationFrame(() =>
        detailRegion.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  }, [records, query, config]);

  return (
    <section className="content-panel">
      <header className="page-header">
        <div>
          <span className="eyebrow">Cadastro</span>
          <div className="dashboard-title-row">
            <h1>{config.title}</h1>
            <AjudaCadastro
              config={config}
              isClient={isClient}
              gerenciaFinanceiro={gerenciaFinanceiro}
            />
          </div>
        </div>
        <AcoesPagina
          onRefresh={() => {
            loadRecords();
            if (isApontamentos) setHistoryVersion((value) => value + 1);
          }}
          loading={loading}
        />
      </header>

      {isApontamentos && (
        <nav className="tasks-tabs" aria-label="Seções de apontamento de horas">
          <button
            type="button"
            className={activeTab === "lancamentos" ? "primary-button" : "secondary-button"}
            onClick={() => setActiveTab("lancamentos")}
          >
            <Clock3 size={16} aria-hidden="true" />
            Lançar horas
          </button>
          <button
            type="button"
            className={activeTab === "historico" ? "primary-button" : "secondary-button"}
            onClick={() => setActiveTab("historico")}
          >
            <History size={16} aria-hidden="true" />
            Histórico
          </button>
        </nav>
      )}

      <div className="feedback-row">
        {Object.entries(optionErrors)
          .filter(([, text]) => text)
          .map(([kind, text]) => (
            <div className="feedback error" role="alert" key={kind}>
              {text}
              <button
                type="button"
                className="secondary-button"
                onClick={() =>
                  ({
                    clientes: loadClientes,
                    projetos: loadProjetos,
                    colaboradores: loadColaboradores,
                    catalog: loadCatalog,
                  })[kind]()
                }
              >
                Tentar novamente
              </button>
            </div>
          ))}
        {message ? (
          <div className="feedback success">
            <Check size={18} />
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="feedback error" role="alert" ref={errorRegion}>
            <X size={18} />
            {error}
          </div>
        ) : null}
        {taskLoadError && (
          <div className="feedback error" role="alert">
            {taskLoadError}
            <button type="button" onClick={() => setTaskLoadVersion((value) => value + 1)}>
              Tentar novamente
            </button>
          </div>
        )}
      </div>

      {isApontamentos && activeTab === "historico" ? (
        <HistoricoApontamentos
          colaboradores={colaboradores}
          projetos={projetos}
          refreshSignal={historyVersion}
        />
      ) : (
        <>
          {isClient && (
            <div
              className={`client-type-picker ${formOpen ? "is-open" : ""}`}
              aria-label="Tipo de cliente"
            >
              {[
                ["PF", "Pessoa Física", UserRound],
                ["PJ", "Pessoa Jurídica", Building2],
              ].map(([kind, label, Icon]) => (
                <button
                  key={kind}
                  type="button"
                  className={`secondary-button client-type-button ${formOpen && clientKind === kind ? "is-selected" : ""}`}
                  disabled={saving}
                  aria-pressed={formOpen && clientKind === kind}
                  aria-expanded={formOpen && clientKind === kind}
                  aria-controls="client-form"
                  onClick={() => chooseClientKind(kind)}
                >
                  <Icon size={21} />
                  <span>+ {label}</span>
                </button>
              ))}
            </div>
          )}
          <div
            ref={formRegion}
            id={isClient ? "client-form" : undefined}
            className={isClient ? `client-form-reveal ${formOpen ? "is-open" : ""}` : undefined}
            inert={isClient && !formOpen ? true : undefined}
            aria-hidden={isClient && !formOpen ? true : undefined}
          >
            <div className={isClient ? "client-form-inner" : undefined}>
              <form className="form-panel" onSubmit={handleSubmit} noValidate>
                <div className="form-title">
                  <Plus size={18} />
                  <strong>
                    {isClient
                      ? `${isEditing ? "Editar" : "Cadastrar"} ${clientKind === "PF" ? "Pessoa Física" : "Pessoa Jurídica"}`
                      : isEditing
                        ? `Editar ${config.singular}`
                        : `Novo ${config.singular}`}
                  </strong>
                </div>

                {formSections ? (
                  formSections.map((section) => (
                    <fieldset
                      className="company-section"
                      key={section}
                      disabled={consultingCnpj || saving}
                    >
                      <legend>{section}</legend>
                      <div className="form-grid">
                        {visibleFields
                          .filter((field) => field.section === section)
                          .map((field) => (
                            <div
                              key={field.name}
                              className={`field ${field.name === "cnpj" || field.type === "texto-longo" ? "field-wide" : ""}`}
                            >
                              <label htmlFor={field.name}>
                                <span>
                                  {field.label}
                                  {field.required || (field.requiredOnCreate && !isEditing)
                                    ? " *"
                                    : ""}
                                </span>
                              </label>
                              {renderField(field)}
                              {fieldErrors[field.name] && (
                                <small id={`${field.name}-error`} role="alert">
                                  {fieldErrors[field.name]}
                                </small>
                              )}
                            </div>
                          ))}
                      </div>
                    </fieldset>
                  ))
                ) : (
                  <div className="form-grid">
                    {visibleFields.map((field) => (
                      <label
                        key={field.name}
                        className={`field ${field.type === "texto-longo" ? "field-wide" : ""}`}
                      >
                        <span>{field.label}</span>
                        {renderField(field)}
                        {fieldErrors[field.name] && (
                          <small id={`${field.name}-error`} role="alert">
                            {fieldErrors[field.name]}
                          </small>
                        )}
                      </label>
                    ))}
                  </div>
                )}

                {config.teamManager &&
                  (isEditing ? (
                    <div className="initial-project-team">
                      <strong>Equipe vinculada</strong>
                      <p>
                        Alterar os dados do projeto preserva a equipe existente. Entradas, saídas e
                        mudanças de papel são registradas no gerenciamento de equipe.
                      </p>
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={saving}
                        onClick={() => openDetailSection(originalRecord)}
                      >
                        Gerenciar equipe do projeto
                      </button>
                    </div>
                  ) : (
                    <EquipeInicialProjeto
                      members={initialTeam}
                      onChange={setInitialTeam}
                      projectStart={formData.dataInicio}
                      disabled={saving}
                    />
                  ))}
                <div className="actions-row">
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={
                      saving ||
                      consultingCnpj ||
                      consultingCep ||
                      Object.values(loadingOptions).some(Boolean) ||
                      Object.values(optionErrors).some(Boolean) ||
                      loadingTarefas ||
                      Boolean(taskLoadError)
                    }
                    title="Salvar"
                  >
                    <Save size={18} />
                    {saving ? "Salvando" : "Salvar"}
                  </button>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                    title={isClient ? "Cancelar cadastro" : "Limpar"}
                  >
                    <RotateCcw size={18} />
                    {isClient ? "Cancelar" : "Limpar"}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <TabelaCadastro
            config={config}
            isClient={isClient}
            filters={filters}
            mudarFiltro={mudarFiltro}
            records={records}
            loading={loading}
            paginacaoRegistros={paginacaoRegistros}
            gerenciaFinanceiro={gerenciaFinanceiro}
            handleEdit={handleEdit}
            openDetailSection={openDetailSection}
            handleInactivate={handleInactivate}
            setDeletingProject={setDeletingProject}
          />
        </>
      )}

      {confirmingRecord &&
        (() => {
          const isDeleting = config.deleteMode === "delete";
          const isReactivating =
            !isDeleting && !config.teamManager && confirmingRecord.status === "INATIVO";
          const actionVerb = isDeleting
            ? "Excluir"
            : isReactivating
              ? "Ativar"
              : config.inactivateLabel || "Inativar";
          const descriptionVerb = isDeleting ? "Excluir definitivamente" : actionVerb;
          return (
            <DialogoConfirmacao
              title={`${actionVerb} ${config.singular}`}
              description={`${descriptionVerb} ${config.singular} "${confirmingRecord.nome || confirmingRecord.nomeCompleto || confirmingRecord.nivel || confirmingRecord.descricao}"?`}
              confirmLabel={descriptionVerb}
              danger={isDeleting}
              onConfirm={executeInactivate}
              onCancel={() => setConfirmingRecord(null)}
            />
          );
        })()}

      {reativacaoPendente && (
        <DialogoConfirmacao
          title={`Reativar projeto ${PROJETO_FINALIZADO[reativacaoPendente]}?`}
          description={`"${formData.nome || originalRecord?.nome || "Projeto"}" está ${PROJETO_FINALIZADO[reativacaoPendente]}. Ao reativar, ele volta a aceitar horas, tarefas, sprints e alterações na equipe. O histórico não muda.`}
          confirmLabel="Reativar projeto"
          danger={false}
          onConfirm={() => {
            setReativacaoPendente(null);
            handleSubmit(null, { reativacaoConfirmada: true });
          }}
          onCancel={() => setReativacaoPendente(null)}
        />
      )}

      {config.key === "remuneracoes" && <BonificacaoPapeis />}
      {config.key === "projetos" && deletingProject && (
        <DialogoExclusaoProjeto
          project={deletingProject}
          onClose={() => setDeletingProject(null)}
          onDeleted={async (project) => {
            setDeletingProject(null);
            if (editingId === project.id) resetForm();
            if (selectedRecord?.id === project.id) setSelectedRecord(null);
            setError("");
            setMessage(`Projeto "${project.nome}" excluído definitivamente.`);
            await loadRecords();
          }}
        />
      )}
      <div ref={detailRegion}>
        {config.teamManager && selectedRecord ? (
          <EquipeProjeto
            key={selectedRecord.id}
            project={selectedRecord}
            onChanged={loadRecords}
            onClose={() => setSelectedRecord(null)}
            pendencia={pendenciaDoLink("equipe", selectedRecord)}
          />
        ) : null}

        {gerenciaFinanceiro && selectedRecord ? (
          <FinanceiroColaborador
            key={selectedRecord.id}
            collaborator={selectedRecord}
            onChanged={loadRecords}
            onClose={() => setSelectedRecord(null)}
            pendencia={pendenciaDoLink("financeiro", selectedRecord)}
          />
        ) : null}
      </div>
    </section>
  );
}
