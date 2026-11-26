/**
 * Prévia do relatório na tela: indicadores, tabelas e textos de cada bloco escolhido. O PDF e o
 * Excel seguem a mesma ordem.
 */

import React from "react";
import { FileChartColumn } from "lucide-react";
import { PaginacaoTabela, usePaginacao } from "../comum/PaginacaoTabela.jsx";
import { BLOCOS, ORDENACOES } from "../../config/blocosRelatorio.js";
import { projectStatusLabel } from "../../config/opcoesProjeto.js";
import {
  LIMITE_LINHAS_PREVIA,
  ROTULO_STATUS_HORAS,
  TIPOS_OCORRENCIA,
  TODOS_STATUS,
  dataBr,
  dataHora,
  mesBr,
  money,
  number,
  percent,
  textoPeriodo,
} from "./formatosRelatorio.js";

function Tabela({ caption, colunas, linhas, vazio, limite }) {
  const visiveis = limite ? linhas.slice(0, limite) : linhas;
  const paginacao = usePaginacao(visiveis);
  if (!linhas.length) return <p className="dashboard-empty">{vazio}</p>;
  return (
    <>
      <div className="dashboard-table">
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              {colunas.map((coluna) => (
                <th
                  key={coluna.titulo}
                  style={coluna.largura ? { minWidth: coluna.largura } : undefined}
                >
                  {coluna.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginacao.itensPaginados.map((linha, indice) => (
              <tr key={linha.chave ?? linha.id ?? indice}>
                {colunas.map((coluna) => {
                  const valor = coluna.valor(linha);
                  const textoDica =
                    typeof valor === "string" || typeof valor === "number"
                      ? String(valor)
                      : undefined;
                  return (
                    <td key={coluna.titulo} title={textoDica}>
                      {valor}
                    </td>
                  );
                })}
              </tr>
            ))}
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
        rotulo={`Páginas de ${caption}`}
      />
      {visiveis.length < linhas.length && (
        <p className="dashboard-empty">
          Mostrando {visiveis.length} de {linhas.length} linhas. O PDF e o Excel trazem todas.
        </p>
      )}
    </>
  );
}

function Indicadores({ itens }) {
  return (
    <div className="dashboard-audit-metrics report-metrics">
      {itens.map(([rotulo, valor, nota]) => (
        <article key={rotulo}>
          <span>{rotulo}</span>
          <strong>{valor}</strong>
          {nota && <small>{nota}</small>}
        </article>
      ))}
    </div>
  );
}

const colunasDosProjetos = [
  { chave: "nome", titulo: "Projeto", valor: (row) => row.nome, largura: 110 },
  { chave: "cliente", titulo: "Cliente", valor: (row) => row.cliente, largura: 120 },
  { chave: "status", titulo: "Status", valor: (row) => projectStatusLabel(row.status) },
  { chave: "orcamento", titulo: "Orçamento", valor: (row) => money(row.orcamento) },
  { chave: "horas", titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
  { chave: "custoBase", titulo: "Custo base", valor: (row) => money(row.custoBase) },
  { chave: "bonificacao", titulo: "Bonificação", valor: (row) => money(row.bonificacao) },
  {
    chave: "custo",
    titulo: "Custo total",
    valor: (row) => (row.horasSemCusto > 0 ? `${money(row.custo)} (parcial)` : money(row.custo)),
  },
  {
    chave: "horasSemCusto",
    titulo: "Horas sem custo",
    valor: (row) => `${number(row.horasSemCusto ?? 0)} h`,
  },
  {
    chave: "assertividade",
    titulo: "Assertividade do orçamento",
    valor: (row) => percent(row.assertividade),
  },
  { chave: "inconsistencias", titulo: "Inconsistências", valor: (row) => row.inconsistencias },
];

const colunasDosClientes = [
  { chave: "nome", titulo: "Cliente", valor: (row) => row.nome, largura: 200 },
  { chave: "projetos", titulo: "Projetos", valor: (row) => row.projetos },
  { chave: "horas", titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
  { chave: "custoBase", titulo: "Custo base", valor: (row) => money(row.custoBase) },
  { chave: "bonificacao", titulo: "Bonificação", valor: (row) => money(row.bonificacao) },
  { chave: "custo", titulo: "Custo total", valor: (row) => money(row.custo) },
  {
    chave: "horasSemCusto",
    titulo: "Horas sem custo",
    valor: (row) => `${number(row.horasSemCusto ?? 0)} h`,
  },
];

const conteudoDoBloco = {
  PROJETOS: (dados, conteudo) => {
    const escolhidas = conteudo.opcoes?.colunasProjetos;
    return (
      <Tabela
        caption="Projetos do recorte"
        vazio="Nenhum projeto no recorte."
        linhas={dados.linhas}
        colunas={colunasDosProjetos.filter(
          (coluna) => !escolhidas || coluna.chave === "nome" || escolhidas.includes(coluna.chave),
        )}
      />
    );
  },
  CLIENTES: (dados, conteudo) => {
    const escolhidas = conteudo?.opcoes?.colunasClientes;
    return (
      <Tabela
        caption="Clientes do recorte"
        vazio="Nenhum cliente no recorte."
        linhas={dados.linhas}
        colunas={colunasDosClientes.filter(
          (coluna) => !escolhidas || coluna.chave === "nome" || escolhidas.includes(coluna.chave),
        )}
      />
    );
  },
  EQUIPES: (dados) => (
    <Tabela
      caption="Equipes (departamentos) do recorte"
      vazio="Nenhuma equipe com horas no recorte."
      linhas={dados.linhas.map((row) => ({ ...row, chave: row.nome }))}
      colunas={[
        { titulo: "Equipe", valor: (row) => row.nome, largura: 160 },
        { titulo: "Colaboradores", valor: (row) => row.colaboradores },
        { titulo: "Projetos", valor: (row) => row.projetos },
        { titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
        { titulo: "Custo base", valor: (row) => money(row.custoBase) },
        { titulo: "Bonificação", valor: (row) => money(row.bonificacao) },
        { titulo: "Custo total", valor: (row) => money(row.custo) },
      ]}
    />
  ),
  HORAS: (dados) => (
    <>
      <Indicadores
        itens={[
          ["Horas totais", `${number(dados.total)} h`, `${dados.apontamentos} apontamentos`],
          ["Horas sem custo", `${number(dados.horasSemCusto)} h`, "Sem valor/hora vigente"],
          ["Horas sem tarefa", `${number(dados.horasSemTarefa)} h`, "Correção não classificada"],
        ]}
      />
      {/* O banco devolve as chaves do JSON em outra ordem; a tabela segue o fluxo do status. */}
      <Tabela
        caption="Horas por status do apontamento"
        vazio="Sem horas no recorte."
        linhas={TODOS_STATUS.map((status) => ({
          chave: status,
          status,
          horas: dados.porStatus[status] ?? 0,
        }))}
        colunas={[
          { titulo: "Status", valor: (row) => ROTULO_STATUS_HORAS[row.status] ?? row.status },
          { titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
        ]}
      />
      <Tabela
        caption="Horas por colaborador"
        vazio="Sem apontamentos no recorte."
        linhas={dados.porColaborador}
        colunas={[
          { titulo: "Colaborador", valor: (row) => row.nome },
          { titulo: "Departamento", valor: (row) => row.departamento || "Sem departamento" },
          { titulo: "Projetos", valor: (row) => row.projetos },
          { titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
        ]}
      />
    </>
  ),
  EVOLUCAO: (dados) => (
    <Tabela
      caption="Horas e custo por mês"
      vazio="Sem horas no recorte."
      linhas={dados.linhas.map((row) => ({ ...row, chave: row.mes }))}
      colunas={[
        { titulo: "Mês", valor: (row) => mesBr(row.mes) },
        { titulo: "Apontamentos", valor: (row) => row.apontamentos },
        { titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
        { titulo: "Custo base", valor: (row) => money(row.custoBase) },
        { titulo: "Bonificação", valor: (row) => money(row.bonificacao) },
        { titulo: "Custo total", valor: (row) => money(row.custo) },
      ]}
    />
  ),
  CUSTO: (dados) => (
    <Indicadores
      itens={[
        [
          "Custo total",
          money(dados.total),
          dados.parcial ? `Parcial: ${number(dados.horasSemCusto)} h sem valor/hora` : null,
        ],
        ["Custo base", money(dados.custoBase), null],
        ["Bonificação", money(dados.bonificacao), null],
        [
          "Assertividade média do orçamento",
          percent(dados.assertividadeMedia),
          dados.assertividadeMedia == null
            ? "Sem projetos com base de cálculo no recorte"
            : `${dados.projetosComAssertividade} projeto(s) com base de cálculo`,
        ],
      ]}
    />
  ),
  INCONSISTENCIAS: (dados) => (
    <>
      <Indicadores
        itens={Object.entries(TIPOS_OCORRENCIA).map(([tipo, rotulo]) => [
          rotulo,
          dados.porTipo[tipo] ?? 0,
          null,
        ])}
      />
      <Tabela
        caption={`${dados.total} ocorrência(s) no recorte`}
        vazio="Nenhuma inconsistência no recorte."
        linhas={dados.ocorrencias}
        limite={LIMITE_LINHAS_PREVIA}
        colunas={[
          { titulo: "Tipo", valor: (row) => TIPOS_OCORRENCIA[row.tipo] ?? row.tipo },
          { titulo: "Projeto", valor: (row) => row.projeto, largura: 160 },
          { titulo: "Colaborador ou tarefa", valor: (row) => row.colaborador || row.tarefa || "—" },
          { titulo: "Data", valor: (row) => (row.data ? dataBr(row.data) : "—") },
          { titulo: "Descrição", valor: (row) => row.descricao, largura: 220 },
        ]}
      />
    </>
  ),
  APONTAMENTOS: (dados) => (
    <Tabela
      caption={`${dados.linhas.length} apontamento(s) no recorte`}
      vazio="Sem apontamentos no recorte."
      linhas={dados.linhas}
      limite={LIMITE_LINHAS_PREVIA}
      colunas={[
        { titulo: "Data", valor: (row) => dataBr(row.data) },
        { titulo: "Projeto", valor: (row) => row.projeto, largura: 120 },
        { titulo: "Tarefa", valor: (row) => row.tarefa || "Sem tarefa", largura: 120 },
        { titulo: "Colaborador", valor: (row) => row.colaborador, largura: 120 },
        { titulo: "Horas", valor: (row) => `${number(row.horas)} h` },
        { titulo: "Status", valor: (row) => ROTULO_STATUS_HORAS[row.status] ?? row.status },
        // Para o Gestor a API não manda o custo de cada lançamento: a coluna some.
        ...(dados.linhas.some((row) => "custo" in row)
          ? [
              {
                titulo: "Custo",
                valor: (row) =>
                  row.semCusto ? `${money(row.custo)} (sem valor/hora)` : money(row.custo),
              },
            ]
          : []),
        { titulo: "Descrição", valor: (row) => row.descricao || "—", largura: 200 },
      ]}
    />
  ),
};

// Etiquetas dos filtros extras e das opções, só quando foram usados.
function etiquetasExtras(conteudo) {
  const filtros = conteudo.filtros ?? {};
  const opcoes = conteudo.opcoes ?? {};
  return [
    filtros.equipe && ["Equipe", filtros.equipe],
    filtros.colaboradorId && [
      "Colaborador",
      conteudo.nomesFiltros?.colaborador ?? `nº ${filtros.colaboradorId}`,
    ],
    filtros.statusProjeto && ["Status do projeto", projectStatusLabel(filtros.statusProjeto)],
    filtros.statusApontamentos?.length && [
      "Horas",
      filtros.statusApontamentos.map((status) => ROTULO_STATUS_HORAS[status]).join(", "),
    ],
    opcoes.ordenacao &&
      opcoes.ordenacao !== "NOME" && [
        "Ordem",
        ORDENACOES.find((item) => item.value === opcoes.ordenacao)?.label ?? opcoes.ordenacao,
      ],
  ].filter(Boolean);
}

// Prévia de um relatório: ainda não gravado (previa) ou lido da cópia gravada.
export function RelatorioPrevia({ relatorio }) {
  const { conteudo } = relatorio;
  const titulo = conteudo.opcoes?.titulo;
  const escolhidos = new Set(conteudo.filtros.projetoIds ?? []);
  const nomesEscolhidos = conteudo.projetos
    .filter((row) => escolhidos.has(row.id))
    .map((row) => row.nome);
  return (
    <section
      className={`dashboard-detail report-preview${relatorio.previa ? " report-preview--draft" : ""}`}
      aria-labelledby="relatorio-titulo"
    >
      <header className="report-preview-header">
        <FileChartColumn size={22} aria-hidden="true" />
        <div>
          <h2 id="relatorio-titulo">
            {relatorio.previa ? "Prévia do relatório" : `Relatório nº ${relatorio.id}`}
            {titulo ? ` — ${titulo}` : ""}
          </h2>
          <p>
            {relatorio.previa
              ? `Calculada em ${dataHora(relatorio.criadoEm)} com os dados atuais. Ainda não foi salva no histórico.`
              : `Gerado em ${dataHora(relatorio.criadoEm)} por ${relatorio.autor ?? "usuário removido"}. Cópia dos dados nesse momento (versão ${relatorio.versao}).`}
          </p>
        </div>
      </header>
      <ul className="dashboard-tags" aria-label="Filtros do relatório">
        <li>
          <span>Período:</span> {textoPeriodo(conteudo.filtros)}
        </li>
        <li>
          <span>Projetos:</span>{" "}
          {nomesEscolhidos.length ? nomesEscolhidos.join(", ") : "Todos com dados no período"}
        </li>
        <li>
          <span>No recorte:</span> {conteudo.projetos.length} projeto(s)
        </li>
        {etiquetasExtras(conteudo).map(([rotulo, valor]) => (
          <li key={rotulo}>
            <span>{rotulo}:</span> {valor}
          </li>
        ))}
      </ul>
      {conteudo.opcoes?.observacoes && (
        <p className="report-notes">
          <strong>Observações:</strong> {conteudo.opcoes.observacoes}
        </p>
      )}
      {conteudo.blocos.map((key) => {
        const bloco = BLOCOS.find((row) => row.key === key);
        return (
          <section className="report-block-section" key={key} aria-labelledby={`bloco-${key}`}>
            <h3 id={`bloco-${key}`}>{bloco?.label ?? key}</h3>
            {conteudoDoBloco[key]?.(conteudo.dados[key], conteudo)}
          </section>
        );
      })}
    </section>
  );
}
