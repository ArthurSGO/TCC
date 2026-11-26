/**
 * [TELA][SEGURANCA] Usuários (só Administrador): cria contas com convite por e-mail, define o perfil
 * e o colaborador vinculado, ativa e inativa contas e reenvia o link para criar a senha.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Edit3, MailPlus, Plus, Power, RotateCcw, Save, Search } from "lucide-react";
import { api } from "../api/conexao.js";
import { useAutenticacao } from "../autenticacao/AutenticacaoContext.jsx";
import { DialogoAjuda } from "../components/comum/DialogoAjuda.jsx";
import { DialogoConfirmacao } from "../components/comum/DialogoConfirmacao.jsx";
import { EtiquetaStatus } from "../components/comum/EtiquetaStatus.jsx";
import { PaginacaoTabela, usePaginacao } from "../components/comum/PaginacaoTabela.jsx";
import { SelecaoComBusca } from "../components/comum/SelecaoComBusca.jsx";
import { contemBusca } from "../utils/textoBusca.js";

export const PERFIS = [
  {
    value: "ADMINISTRADOR",
    label: "Administrador",
    descricao: "Acesso a tudo, inclusive a esta tela de usuários.",
  },
  {
    value: "GESTOR",
    label: "Gestor",
    descricao: "Acesso a tudo, menos à gestão de usuários.",
  },
  {
    value: "COLABORADOR",
    label: "Colaborador",
    descricao: "Só lança e consulta as próprias horas em Minhas horas.",
  },
];
export const rotuloPerfil = (perfil) =>
  PERFIS.find((item) => item.value === perfil)?.label ?? perfil;

const FORM_VAZIO = { nomeUsuario: "", email: "", perfil: "GESTOR", colaboradorId: "" };
const erroDa = (error, padrao) => error.response?.data?.message || padrao;

export function UsuariosPage() {
  const { user } = useAutenticacao();
  const [usuarios, setUsuarios] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(FORM_VAZIO);
  const [editando, setEditando] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [convite, setConvite] = useState(null);
  const [busca, setBusca] = useState("");
  const [confirmando, setConfirmando] = useState(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const [contas, pessoas] = await Promise.all([
        api.get("/usuarios"),
        api.get("/colaboradores", { params: { status: "ATIVO" } }),
      ]);
      setUsuarios(contas.data);
      setColaboradores(Array.isArray(pessoas.data) ? pessoas.data : (pessoas.data.itens ?? []));
    } catch (error) {
      setErro(erroDa(error, "Não foi possível carregar os usuários."));
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  // Colaboradores ativos que ainda não têm conta (mais o da conta em edição).
  const opcoesColaborador = useMemo(() => {
    const usados = new Set(
      usuarios
        .filter((conta) => conta.colaboradorId && conta.id !== editando?.id)
        .map((conta) => conta.colaboradorId),
    );
    return [
      { value: "", label: "Sem vínculo" },
      ...colaboradores
        .filter((pessoa) => !usados.has(pessoa.id))
        .map((pessoa) => ({ value: String(pessoa.id), label: pessoa.nomeCompleto })),
    ];
  }, [colaboradores, usuarios, editando]);

  const filtrados = useMemo(
    () =>
      usuarios.filter((conta) =>
        contemBusca(
          busca,
          [
            conta.nomeUsuario,
            conta.email,
            conta.colaborador?.nomeCompleto,
            rotuloPerfil(conta.perfil),
          ]
            .filter(Boolean)
            .join(" "),
        ),
      ),
    [usuarios, busca],
  );
  const paginacao = usePaginacao(filtrados);

  function mudar(event) {
    const { name, value } = event.target;
    setForm((atual) => ({ ...atual, [name]: value }));
  }

  function limpar() {
    setForm(FORM_VAZIO);
    setEditando(null);
    setErro("");
  }

  function editar(conta) {
    setEditando(conta);
    setForm({
      nomeUsuario: conta.nomeUsuario,
      email: conta.email,
      perfil: conta.perfil,
      colaboradorId: conta.colaboradorId ? String(conta.colaboradorId) : "",
    });
    setErro("");
    setSucesso("");
    setConvite(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function salvar(event) {
    event.preventDefault();
    setErro("");
    setSucesso("");
    setConvite(null);
    if (form.perfil === "COLABORADOR" && !form.colaboradorId) {
      setErro("Escolha o colaborador desta conta: o perfil Colaborador lança as próprias horas.");
      return;
    }
    const dados = {
      nomeUsuario: form.nomeUsuario.trim(),
      email: form.email.trim(),
      perfil: form.perfil,
      colaboradorId: form.colaboradorId ? Number(form.colaboradorId) : null,
    };
    setSalvando(true);
    try {
      if (editando) {
        await api.put(`/usuarios/${editando.id}`, dados);
        setSucesso(`Conta "${dados.nomeUsuario}" atualizada.`);
      } else {
        const { data } = await api.post("/usuarios", dados);
        setConvite({ ...data.convite, email: data.usuario.email });
        setSucesso(`Conta "${data.usuario.nomeUsuario}" criada.`);
      }
      limpar();
      await carregar();
    } catch (error) {
      setErro(erroDa(error, "Não foi possível salvar a conta."));
    } finally {
      setSalvando(false);
    }
  }

  async function reenviar(conta) {
    setErro("");
    setSucesso("");
    try {
      const { data } = await api.post(`/usuarios/${conta.id}/convite`);
      setConvite({ ...data, email: conta.email });
      setSucesso(`Novo link gerado para "${conta.nomeUsuario}". O anterior deixou de valer.`);
    } catch (error) {
      setErro(erroDa(error, "Não foi possível gerar o link."));
    }
  }

  async function alternarStatus() {
    const conta = confirmando;
    setConfirmando(null);
    setErro("");
    setSucesso("");
    const status = conta.status === "ATIVO" ? "INATIVO" : "ATIVO";
    try {
      await api.put(`/usuarios/${conta.id}`, { status });
      setSucesso(
        status === "ATIVO"
          ? `Conta "${conta.nomeUsuario}" reativada.`
          : `Conta "${conta.nomeUsuario}" inativada: ela não entra mais no sistema.`,
      );
      await carregar();
    } catch (error) {
      setErro(erroDa(error, "Não foi possível mudar o status da conta."));
    }
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(convite.link);
      setSucesso("Link copiado.");
    } catch {
      setErro("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  }

  const perfilEscolhido = PERFIS.find((item) => item.value === form.perfil);

  return (
    <section className="content-panel">
      <header className="page-header">
        <div>
          <span className="eyebrow">Administração</span>
          <div className="dashboard-title-row">
            <h1>Usuários</h1>
            <DialogoAjuda title="Ajuda — Usuários">
              <section>
                <h3>Perfis</h3>
                {PERFIS.map((perfil) => (
                  <p key={perfil.value}>
                    <strong>{perfil.label}:</strong> {perfil.descricao}
                  </p>
                ))}
              </section>
              <section>
                <h3>Convite</h3>
                <p>
                  Ao criar a conta, a pessoa recebe por e-mail um link para criar a própria senha,
                  válido por 72 horas. O link também aparece aqui para ser repassado caso o e-mail
                  não chegue. Gerar um novo link invalida o anterior.
                </p>
              </section>
              <section>
                <h3>Colaborador vinculado</h3>
                <p>
                  O perfil Colaborador precisa de um cadastro de colaborador: é nele que as horas
                  ficam registradas. Gestores e administradores também podem ter um vínculo para
                  lançar as próprias horas.
                </p>
              </section>
            </DialogoAjuda>
          </div>
        </div>
      </header>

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

      {convite && (
        <div className={`feedback ${convite.emailEnviado ? "success" : "warning"} user-invite`}>
          <p>
            {convite.emailEnviado
              ? `Convite enviado para ${convite.email}. Se não chegar, repasse o link abaixo (vale até ${new Date(convite.expiraEm).toLocaleString("pt-BR")}).`
              : `Não foi possível enviar o e-mail para ${convite.email}. Repasse o link abaixo à pessoa (vale até ${new Date(convite.expiraEm).toLocaleString("pt-BR")}).`}
          </p>
          <div className="user-invite-link">
            <input
              readOnly
              value={convite.link}
              aria-label="Link do convite"
              onFocus={(event) => event.target.select()}
            />
            <button type="button" className="secondary-button" onClick={copiarLink}>
              <Copy size={16} />
              Copiar
            </button>
          </div>
        </div>
      )}

      <form className="form-panel" onSubmit={salvar} noValidate>
        <div className="form-title">
          <Plus size={18} />
          <strong>{editando ? `Editar conta "${editando.nomeUsuario}"` : "Nova conta"}</strong>
        </div>
        <fieldset className="form-fieldset" disabled={salvando}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="nomeUsuario">
                <span>Usuário *</span>
              </label>
              <input
                id="nomeUsuario"
                name="nomeUsuario"
                value={form.nomeUsuario}
                onChange={mudar}
                autoComplete="off"
                placeholder="Ex.: ana.lima"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="email">
                <span>E-mail *</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={mudar}
                autoComplete="off"
                placeholder="Para onde vai o convite"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="perfil">
                <span>Perfil *</span>
              </label>
              <select id="perfil" name="perfil" value={form.perfil} onChange={mudar}>
                {PERFIS.map((perfil) => (
                  <option key={perfil.value} value={perfil.value}>
                    {perfil.label}
                  </option>
                ))}
              </select>
              <small className="field-help">{perfilEscolhido?.descricao}</small>
            </div>
            <div className="field">
              <label htmlFor="colaboradorId">
                <span>Colaborador vinculado{form.perfil === "COLABORADOR" ? " *" : ""}</span>
              </label>
              <SelecaoComBusca
                id="colaboradorId"
                name="colaboradorId"
                options={opcoesColaborador}
                value={form.colaboradorId}
                onChange={mudar}
                placeholder="Sem vínculo"
                ariaLabel="Colaborador vinculado"
                disabled={salvando}
              />
            </div>
          </div>
        </fieldset>
        <div className="actions-row">
          <button className="primary-button" type="submit" disabled={salvando}>
            <Save size={18} />
            {salvando ? "Salvando" : editando ? "Salvar" : "Criar e enviar convite"}
          </button>
          <button className="secondary-button" type="button" onClick={limpar} disabled={salvando}>
            <RotateCcw size={18} />
            {editando ? "Cancelar" : "Limpar"}
          </button>
        </div>
      </form>

      <div className="table-panel">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={18} />
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar"
              aria-label="Buscar usuários"
            />
          </label>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Usuário</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Colaborador</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {paginacao.itensPaginados.length === 0 ? (
                <tr>
                  <td className="empty-cell" colSpan={6}>
                    {carregando ? "Carregando usuários" : "Nenhum usuário encontrado"}
                  </td>
                </tr>
              ) : (
                paginacao.itensPaginados.map((conta) => (
                  <tr key={conta.id}>
                    <td>
                      {conta.nomeUsuario}
                      {conta.id === user.id && <span className="field-help"> (você)</span>}
                    </td>
                    <td title={conta.email}>{conta.email}</td>
                    <td>{rotuloPerfil(conta.perfil)}</td>
                    <td>{conta.colaborador?.nomeCompleto ?? "—"}</td>
                    <td>
                      <EtiquetaStatus status={conta.status} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => editar(conta)}
                          title="Editar"
                          aria-label={`Editar ${conta.nomeUsuario}`}
                        >
                          <Edit3 size={17} />
                        </button>
                        {conta.status === "ATIVO" && (
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => reenviar(conta)}
                            title="Gerar novo link de senha"
                            aria-label={`Gerar novo link de senha para ${conta.nomeUsuario}`}
                          >
                            <MailPlus size={17} />
                          </button>
                        )}
                        {conta.id !== user.id && (
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => setConfirmando(conta)}
                            title={conta.status === "ATIVO" ? "Inativar" : "Reativar"}
                            aria-label={`${conta.status === "ATIVO" ? "Inativar" : "Reativar"} ${conta.nomeUsuario}`}
                          >
                            <Power size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginacaoTabela
          pagina={paginacao.pagina}
          totalPaginas={paginacao.totalPaginas}
          totalItens={paginacao.totalItens}
          inicio={paginacao.inicio}
          fim={paginacao.fim}
          onPageChange={paginacao.setPagina}
          rotulo="Páginas de usuários"
        />
      </div>

      {confirmando && (
        <DialogoConfirmacao
          title={confirmando.status === "ATIVO" ? "Inativar conta" : "Reativar conta"}
          description={
            confirmando.status === "ATIVO"
              ? `Inativar a conta "${confirmando.nomeUsuario}"? Ela deixa de entrar no sistema na hora; os registros dela continuam.`
              : `Reativar a conta "${confirmando.nomeUsuario}"? Ela volta a entrar com a senha que já tinha.`
          }
          confirmLabel={confirmando.status === "ATIVO" ? "Inativar" : "Reativar"}
          danger={confirmando.status === "ATIVO"}
          onConfirm={alternarStatus}
          onCancel={() => setConfirmando(null)}
        />
      )}
    </section>
  );
}
