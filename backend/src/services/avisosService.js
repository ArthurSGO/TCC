/**
 * [SERVICE] Avisos por e-mail.
 * - Horas aprovadas: depois de uma aprovação (em lote ou individual), cada colaborador com conta
 *   recebe um resumo com quantos lançamentos e quantas horas foram aprovados e por quem.
 * - Lembrete semanal: quem tem conta, está na equipe de algum projeto ativo e lançou menos que a
 *   meta (padrão: nenhuma hora) na semana anterior recebe um lembrete com o link de Minhas horas.
 *   Cada pessoa recebe no máximo um lembrete por semana (tabela lembretes_envios).
 * Falhas de envio vão para o log do servidor e nunca desfazem a operação que gerou o aviso.
 */

import { env } from "../config/env.js";
import { avisosRepository } from "../repositories/avisosRepository.js";
import { emailService } from "./emailService.js";
import { financeDay, todayFinanceDate } from "../utils/datasFinanceiras.js";

const DIA = 86400000;
const horasBr = (valor) =>
  Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const diaBr = (data) => financeDay(data).split("-").reverse().join("/");
const linkMinhasHoras = () => `${String(env.frontendUrl).replace(/\/+$/, "")}/minhas-horas`;

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
}

// Semana anterior à de hoje: de segunda a domingo, em datas UTC como as dos apontamentos.
export function semanaAnterior(hoje = todayFinanceDate()) {
  const diaDaSemana = (hoje.getUTCDay() + 6) % 7; // segunda = 0
  const inicio = new Date(hoje.getTime() - (diaDaSemana + 7) * DIA);
  return { inicio, fim: new Date(inicio.getTime() + 6 * DIA) };
}

export function abaixoDaMeta(horas, meta = env.lembretes.metaHoras) {
  return meta > 0 ? Number(horas) < meta : Number(horas) === 0;
}

function mensagemAprovacao(conta, resumo, aprovador) {
  const lancamentos = resumo.quantidade === 1 ? "1 lançamento" : `${resumo.quantidade} lançamentos`;
  const texto = [
    `Olá, ${conta.nomeUsuario}.`,
    "",
    `${aprovador} aprovou ${lancamentos} seus, somando ${horasBr(resumo.horas)} h.`,
    "Horas aprovadas não podem mais ser alteradas por você; se algo estiver errado, fale com o gestor.",
    "",
    `Veja em Minhas horas: ${linkMinhasHoras()}`,
  ].join("\n");
  const html = `<p>Olá, ${escapeHtml(conta.nomeUsuario)}.</p>
<p><strong>${escapeHtml(aprovador)}</strong> aprovou ${lancamentos} seus, somando <strong>${horasBr(resumo.horas)} h</strong>.</p>
<p>Horas aprovadas não podem mais ser alteradas por você; se algo estiver errado, fale com o gestor.</p>
<p><a href="${escapeHtml(linkMinhasHoras())}">Ver em Minhas horas</a></p>`;
  return { assunto: `Horas aprovadas: ${horasBr(resumo.horas)} h — CODE BI`, texto, html };
}

function mensagemLembrete(candidato, inicio, fim) {
  const periodo = `${diaBr(inicio)} a ${diaBr(fim)}`;
  const situacao = Number(candidato.horas)
    ? `você lançou ${horasBr(candidato.horas)} h`
    : "você não lançou horas";
  const texto = [
    `Olá, ${candidato.nomeUsuario}.`,
    "",
    `Na semana de ${periodo}, ${situacao} no CODE BI.`,
    "Se trabalhou em algum projeto nesses dias, registre as horas para que entrem na aprovação e no fechamento do mês.",
    "",
    `Lançar em Minhas horas: ${linkMinhasHoras()}`,
  ].join("\n");
  const html = `<p>Olá, ${escapeHtml(candidato.nomeUsuario)}.</p>
<p>Na semana de <strong>${periodo}</strong>, ${situacao} no CODE BI.</p>
<p>Se trabalhou em algum projeto nesses dias, registre as horas para que entrem na aprovação e no fechamento do mês.</p>
<p><a href="${escapeHtml(linkMinhasHoras())}">Lançar em Minhas horas</a></p>`;
  return { assunto: `Lembrete: horas da semana de ${periodo} — CODE BI`, texto, html };
}

export const avisosService = {
  // Resumo por colaborador das horas aprovadas. registros: [{ colaboradorId, horas }].
  async horasAprovadas(registros, aprovador) {
    if (!env.emailAvisos || !registros.length) return 0;
    const porColaborador = new Map();
    for (const { colaboradorId, horas } of registros) {
      const atual = porColaborador.get(colaboradorId) ?? { quantidade: 0, horas: 0 };
      porColaborador.set(colaboradorId, {
        quantidade: atual.quantidade + 1,
        horas: atual.horas + Number(horas),
      });
    }
    const contas = await avisosRepository.contasDosColaboradores([...porColaborador.keys()]);
    let enviados = 0;
    for (const conta of contas) {
      // Quem aprova as próprias horas não precisa ser avisado.
      if (conta.id === aprovador?.id) continue;
      const { assunto, texto, html } = mensagemAprovacao(
        conta,
        porColaborador.get(conta.colaboradorId),
        aprovador?.nomeUsuario ?? "O gestor",
      );
      try {
        await emailService.enviar({ para: conta.email, assunto, texto, html });
        enviados++;
      } catch (error) {
        console.error(`Falha ao avisar ${conta.nomeUsuario} das horas aprovadas:`, error.message);
      }
    }
    return enviados;
  },

  // Dispara o aviso depois da resposta, sem atrasar nem derrubar a aprovação.
  avisarHorasAprovadas(registros, aprovador) {
    this.horasAprovadas(registros, aprovador).catch((error) =>
      console.error("Falha ao preparar o aviso de horas aprovadas:", error.message),
    );
  },

  // Quem receberia (ou já recebeu) o lembrete da semana anterior.
  async previaLembrete(hoje = todayFinanceDate()) {
    const { inicio, fim } = semanaAnterior(hoje);
    const [candidatos, envios] = await Promise.all([
      avisosRepository.candidatosLembrete(inicio, fim),
      avisosRepository.enviosDaSemana(inicio),
    ]);
    const enviados = new Map(envios.map((envio) => [envio.colaboradorId, envio]));
    return {
      inicio: financeDay(inicio),
      fim: financeDay(fim),
      metaHoras: env.lembretes.metaHoras,
      pessoas: candidatos
        .filter((candidato) => abaixoDaMeta(candidato.horas))
        .map((candidato) => ({
          colaboradorId: candidato.colaboradorId,
          nome: candidato.nomeCompleto,
          email: candidato.email,
          horas: Number(candidato.horas),
          enviadoEm: enviados.get(candidato.colaboradorId)?.enviadoEm ?? null,
        })),
      enviadosAntes: envios.length,
    };
  },

  // Envia o lembrete da semana anterior a quem ainda não recebeu.
  async enviarLembretes(hoje = todayFinanceDate()) {
    const { inicio, fim } = semanaAnterior(hoje);
    const candidatos = (await avisosRepository.candidatosLembrete(inicio, fim)).filter(
      (candidato) => abaixoDaMeta(candidato.horas),
    );
    const resultado = { enviados: 0, jaEnviados: 0, falhas: 0 };
    for (const candidato of candidatos) {
      const reservado = await avisosRepository.reservarEnvio({
        semana: inicio,
        colaboradorId: candidato.colaboradorId,
        email: candidato.email,
        horas: candidato.horas,
      });
      if (!reservado) {
        resultado.jaEnviados++;
        continue;
      }
      try {
        await emailService.enviar({
          para: candidato.email,
          ...mensagemLembrete(candidato, inicio, fim),
        });
        resultado.enviados++;
      } catch (error) {
        resultado.falhas++;
        await avisosRepository.cancelarEnvio(inicio, candidato.colaboradorId);
        console.error(`Falha ao enviar o lembrete para ${candidato.nomeUsuario}:`, error.message);
      }
    }
    return { inicio: financeDay(inicio), fim: financeDay(fim), ...resultado };
  },
};

// [INICIO] Envio automático: confere de hora em hora; às segundas, a partir de LEMBRETE_HORA
// (Brasília), envia o lembrete da semana anterior. A tabela de envios evita repetir, inclusive com
// mais de uma instância da API rodando.
export function agendarLembretes() {
  if (!env.emailAvisos || !env.lembretes.automatico) return null;
  const conferir = () => {
    const agora = new Date();
    const partes = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Sao_Paulo",
        weekday: "short",
        hour: "numeric",
        hourCycle: "h23",
      })
        .formatToParts(agora)
        .map((parte) => [parte.type, parte.value]),
    );
    if (partes.weekday !== "Mon" || Number(partes.hour) < env.lembretes.hora) return;
    avisosService
      .enviarLembretes()
      .then(({ enviados, falhas }) => {
        if (enviados || falhas)
          console.log(`Lembretes semanais: ${enviados} enviados, ${falhas} com falha.`);
      })
      .catch((error) => console.error("Falha nos lembretes semanais:", error.message));
  };
  conferir();
  const timer = setInterval(conferir, 60 * 60 * 1000);
  timer.unref();
  return timer;
}
