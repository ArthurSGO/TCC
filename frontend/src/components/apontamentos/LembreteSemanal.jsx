/**
 * Lembrete semanal de horas (na tela Aprovação de horas): mostra quem não lançou
 * horas na semana anterior e já recebeu ou vai receber o lembrete por e-mail, com o envio manual.
 * O envio automático acontece às segundas de manhã; ninguém recebe o mesmo lembrete duas vezes.
 */

import React, { useCallback, useEffect, useState } from "react";
import { BellRing, ChevronDown, ChevronUp } from "lucide-react";
import { api } from "../../api/conexao.js";

const diaBr = (dia) => dia.split("-").reverse().join("/");
const horasBr = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function LembreteSemanal() {
  const [previa, setPrevia] = useState(null);
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [retorno, setRetorno] = useState(null);

  const carregar = useCallback(async () => {
    try {
      const { data } = await api.get("/lembretes/semana");
      setPrevia(data);
    } catch (error) {
      setRetorno({
        tipo: "error",
        texto: error.response?.data?.message || "Não foi possível carregar o lembrete semanal.",
      });
    }
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function enviar() {
    setEnviando(true);
    setRetorno(null);
    try {
      const { data } = await api.post("/lembretes/semana");
      const partes = [
        `${data.enviados} ${data.enviados === 1 ? "lembrete enviado" : "lembretes enviados"}`,
      ];
      if (data.falhas) partes.push(`${data.falhas} com falha no envio (tente de novo mais tarde)`);
      setRetorno({ tipo: data.falhas ? "warning" : "success", texto: `${partes.join("; ")}.` });
      await carregar();
    } catch (error) {
      setRetorno({
        tipo: "error",
        texto: error.response?.data?.message || "Não foi possível enviar os lembretes.",
      });
    } finally {
      setEnviando(false);
    }
  }

  if (!previa)
    return retorno ? <div className={`feedback ${retorno.tipo}`}>{retorno.texto}</div> : null;
  const faltam = previa.pessoas.filter((pessoa) => !pessoa.enviadoEm);
  const uma = previa.pessoas.length === 1;
  const criterio =
    previa.metaHoras > 0
      ? `${uma ? "lançou" : "lançaram"} menos de ${horasBr(previa.metaHoras)} h`
      : `não ${uma ? "lançou" : "lançaram"} horas`;

  return (
    <section className="form-panel reminder-panel" aria-labelledby="lembrete-titulo">
      <div className="form-title">
        <BellRing size={18} />
        <strong id="lembrete-titulo">
          Lembrete da semana de {diaBr(previa.inicio)} a {diaBr(previa.fim)}
        </strong>
      </div>
      <p className="field-help">
        {previa.pessoas.length
          ? `${previa.pessoas.length} ${previa.pessoas.length === 1 ? "pessoa com conta e equipe ativa" : "pessoas com conta e equipe ativa"} ${criterio} nessa semana; ${previa.pessoas.length - faltam.length} já ${previa.pessoas.length - faltam.length === 1 ? "recebeu" : "receberam"} o lembrete.`
          : `Todas as pessoas com conta e equipe ativa lançaram horas nessa semana.`}{" "}
        O envio automático acontece às segundas de manhã.
      </p>
      {retorno && (
        <div className={`feedback ${retorno.tipo}`} role="status">
          {retorno.texto}
        </div>
      )}
      <div className="actions-row">
        <button
          type="button"
          className="secondary-button"
          onClick={enviar}
          disabled={enviando || !faltam.length}
        >
          <BellRing size={18} />
          {enviando
            ? "Enviando"
            : faltam.length
              ? `Enviar agora para ${faltam.length} ${faltam.length === 1 ? "pessoa" : "pessoas"}`
              : "Nada a enviar"}
        </button>
        {previa.pessoas.length > 0 && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => setAberto((atual) => !atual)}
            aria-expanded={aberto}
            aria-controls="lembrete-pessoas"
          >
            {aberto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            {aberto ? "Esconder a lista" : "Ver quem recebe"}
          </button>
        )}
      </div>
      {aberto && (
        <ul id="lembrete-pessoas" className="reminder-list">
          {previa.pessoas.map((pessoa) => (
            <li key={pessoa.colaboradorId}>
              <span>
                {pessoa.nome} <small>({pessoa.email})</small>
              </span>
              <small>
                {horasBr(pessoa.horas)} h ·{" "}
                {pessoa.enviadoEm
                  ? `lembrete enviado em ${new Date(pessoa.enviadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`
                  : "ainda não recebeu"}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
