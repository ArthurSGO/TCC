/**
 * [TELA] Fechamento do mês (Administrador e Gestor): mostra os últimos meses com as horas por
 * status e fecha os meses já terminados sem horas Pendentes. Mês fechado não aceita lançar,
 * alterar ou excluir horas (o banco recusa); aprovar e faturar continuam liberados. Só o
 * Administrador reabre.
 */

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock, LockOpen } from "lucide-react";
import { api } from "../api/conexao.js";
import { useAutenticacao } from "../autenticacao/AutenticacaoContext.jsx";
import { DialogoAjuda } from "../components/comum/DialogoAjuda.jsx";
import { DialogoConfirmacao } from "../components/comum/DialogoConfirmacao.jsx";

const erroDa = (error, padrao) => error.response?.data?.message || padrao;
const horasBr = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const quando = (valor) =>
  new Date(valor).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function nomeDoMes(competencia) {
  const [ano, mes] = competencia.split("-").map(Number);
  const nome = new Date(Date.UTC(ano, mes - 1, 1)).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return nome.charAt(0).toLocaleUpperCase("pt-BR") + nome.slice(1);
}

function situacao(mes) {
  if (mes.fechado)
    return {
      classe: "status-faturado",
      texto: "Fechado",
      detalhe: `por ${mes.registro.fechadoPor?.nomeUsuario ?? "conta removida"} em ${quando(mes.registro.fechadoEm)}`,
    };
  if (!mes.terminado) return { classe: "status-encerrado", texto: "Em andamento", detalhe: "" };
  const reaberto = mes.registro?.reabertoEm
    ? `reaberto por ${mes.registro.reabertoPor?.nomeUsuario ?? "conta removida"} em ${quando(mes.registro.reabertoEm)}`
    : "";
  if (mes.porStatus.PENDENTE.quantidade)
    return { classe: "status-pendente", texto: "Com pendências", detalhe: reaberto };
  return { classe: "status-aprovado", texto: "Pronto para fechar", detalhe: reaberto };
}

export function FechamentoMesPage() {
  const { user } = useAutenticacao();
  const [meses, setMeses] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [confirmando, setConfirmando] = useState(null);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const { data } = await api.get("/fechamentos", { params: { meses: 12 } });
      setMeses(data);
    } catch (error) {
      setErro(erroDa(error, "Não foi possível carregar os meses."));
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function executar() {
    const { acao, mes } = confirmando;
    setConfirmando(null);
    setErro("");
    setSucesso("");
    try {
      if (acao === "fechar") {
        await api.post(`/fechamentos/${mes.competencia}`);
        setSucesso(`${nomeDoMes(mes.competencia)} fechado.`);
      } else {
        await api.delete(`/fechamentos/${mes.competencia}`);
        setSucesso(
          `${nomeDoMes(mes.competencia)} reaberto: as horas desse mês voltam a ser editáveis.`,
        );
      }
      await carregar();
    } catch (error) {
      setErro(erroDa(error, "Não foi possível concluir a operação."));
    }
  }

  return (
    <section className="content-panel">
      <header className="page-header">
        <div>
          <span className="eyebrow">Operação</span>
          <div className="dashboard-title-row">
            <h1>Fechamento do mês</h1>
            <DialogoAjuda title="Ajuda — Fechamento do mês">
              <section>
                <h3>Fechar</h3>
                <p>
                  Um mês pode ser fechado depois que termina e quando não tem mais horas Pendentes.
                  Revise e aprove as horas em Aprovação de horas antes.
                </p>
              </section>
              <section>
                <h3>O que muda</h3>
                <p>
                  Com o mês fechado, ninguém lança, altera, exclui ou move horas para ele, nem pela
                  importação por planilha. Aprovar e faturar continuam liberados.
                </p>
              </section>
              <section>
                <h3>Reabrir</h3>
                <p>
                  Só administradores reabrem um mês. A reabertura fica registrada com quem fez e
                  quando; depois das correções, feche o mês de novo.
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

      <div className="table-panel">
        <div className="table-wrap">
          <table className="closing-table">
            <thead>
              <tr>
                <th>Mês</th>
                <th>Situação</th>
                <th>Pendentes</th>
                <th>Aprovadas</th>
                <th>Faturadas</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {meses.length === 0 ? (
                <tr>
                  <td className="empty-cell" colSpan={6}>
                    {carregando ? "Carregando meses" : "Nenhum mês para mostrar"}
                  </td>
                </tr>
              ) : (
                meses.map((mes) => {
                  const estado = situacao(mes);
                  const { PENDENTE, APROVADO, FATURADO } = mes.porStatus;
                  return (
                    <tr key={mes.competencia}>
                      <td>
                        <strong>{nomeDoMes(mes.competencia)}</strong>
                      </td>
                      <td>
                        <span className={`status ${estado.classe}`}>{estado.texto}</span>
                        {estado.detalhe && (
                          <small className="closing-detail">{estado.detalhe}</small>
                        )}
                      </td>
                      <td>
                        {PENDENTE.quantidade ? (
                          <Link to="/aprovacao-horas" title="Revisar em Aprovação de horas">
                            {PENDENTE.quantidade} ({horasBr(PENDENTE.horas)} h)
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {APROVADO.quantidade
                          ? `${APROVADO.quantidade} (${horasBr(APROVADO.horas)} h)`
                          : "—"}
                      </td>
                      <td>
                        {FATURADO.quantidade
                          ? `${FATURADO.quantidade} (${horasBr(FATURADO.horas)} h)`
                          : "—"}
                      </td>
                      <td>
                        {mes.fechado ? (
                          user.perfil === "ADMINISTRADOR" ? (
                            <button
                              type="button"
                              className="secondary-button"
                              onClick={() => setConfirmando({ acao: "reabrir", mes })}
                            >
                              <LockOpen size={16} />
                              Reabrir
                            </button>
                          ) : (
                            <span className="field-help">Só administradores reabrem</span>
                          )
                        ) : mes.terminado ? (
                          <button
                            type="button"
                            className="primary-button"
                            disabled={Boolean(PENDENTE.quantidade)}
                            title={
                              PENDENTE.quantidade
                                ? "Aprove ou corrija as horas pendentes antes de fechar"
                                : undefined
                            }
                            onClick={() => setConfirmando({ acao: "fechar", mes })}
                          >
                            <Lock size={16} />
                            Fechar
                          </button>
                        ) : (
                          <span className="field-help">Fecha depois do último dia</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmando && (
        <DialogoConfirmacao
          title={confirmando.acao === "fechar" ? "Fechar mês" : "Reabrir mês"}
          description={
            confirmando.acao === "fechar"
              ? `Fechar ${nomeDoMes(confirmando.mes.competencia)}? Ninguém mais lança, altera ou exclui horas desse mês até um administrador reabri-lo.`
              : `Reabrir ${nomeDoMes(confirmando.mes.competencia)}? As horas desse mês voltam a aceitar lançamentos, edições e exclusões.`
          }
          confirmLabel={confirmando.acao === "fechar" ? "Fechar mês" : "Reabrir"}
          danger={confirmando.acao === "reabrir"}
          onConfirm={executar}
          onCancel={() => setConfirmando(null)}
        />
      )}
    </section>
  );
}
