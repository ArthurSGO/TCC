/**
 * Tabela das telas de cadastro: busca, filtro de status, colunas de config/cadastros.jsx, ações
 * de cada linha (Dashboard, Editar, Equipe, Financeiro, Inativar/Ativar/Excluir) e paginação.
 */

import React from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  BarChart3,
  Edit3,
  RotateCcw,
  Search,
  Trash2,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { PaginacaoTabela } from "../comum/PaginacaoTabela.jsx";
import { readValue } from "../../utils/formularioCadastro.js";

export function TabelaCadastro({
  config,
  isClient,
  filters,
  mudarFiltro,
  records,
  loading,
  paginacaoRegistros,
  gerenciaFinanceiro,
  handleEdit,
  openDetailSection,
  handleInactivate,
  setDeletingProject,
}) {
  return (
    <div className="table-panel">
      <div className="table-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input
            value={filters.busca}
            onChange={(event) => mudarFiltro("busca", event.target.value)}
            placeholder="Buscar"
          />
        </label>

        <select
          value={filters.status}
          onChange={(event) => mudarFiltro("status", event.target.value)}
          title="Filtrar por status"
        >
          <option value="">Todos</option>
          {config.fields
            .find((field) => field.name === "status")
            ?.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
        </select>
      </div>

      <div className="table-wrap">
        <table className={isClient ? "clients-table" : undefined}>
          <thead>
            <tr>
              {config.columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td className="empty-cell" colSpan={config.columns.length + 1}>
                  {loading
                    ? "Carregando registros"
                    : filters.busca || filters.status
                      ? "Nenhum registro encontrado"
                      : (config.emptyMessage ?? "Nenhum registro encontrado")}
                </td>
              </tr>
            ) : (
              paginacaoRegistros.itensPaginados.map((record) => (
                <tr key={record.id}>
                  {config.columns.map((column) => {
                    const content = readValue(record, column);
                    const textTitle =
                      typeof content === "string" || typeof content === "number"
                        ? String(content)
                        : undefined;
                    return (
                      <td key={column.key} title={textTitle}>
                        {column.limitarLinhas ? (
                          <span className="celula-limitada">{content}</span>
                        ) : (
                          content
                        )}
                      </td>
                    );
                  })}
                  <td>
                    <div className="row-actions">
                      {(config.key === "projetos" || config.key === "colaboradores") && (
                        <Link
                          className="icon-button"
                          to={`/dashboard/${config.key}/${record.id}`}
                          title="Dashboard"
                          aria-label={`Dashboard de ${record.nome || record.nomeCompleto}`}
                        >
                          <BarChart3 size={17} />
                        </Link>
                      )}
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => handleEdit(record)}
                        title="Editar"
                      >
                        <Edit3 size={17} />
                      </button>
                      {config.teamManager ? (
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => openDetailSection(record)}
                          title="Equipe"
                        >
                          <UsersRound size={17} />
                        </button>
                      ) : null}
                      {gerenciaFinanceiro ? (
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => openDetailSection(record)}
                          title="Financeiro"
                        >
                          <WalletCards size={17} />
                        </button>
                      ) : null}
                      {(() => {
                        const isDeleting = config.deleteMode === "delete";
                        const isReactivating =
                          !isDeleting && !config.teamManager && record.status === "INATIVO";
                        const actionLabel = isDeleting
                          ? "Excluir"
                          : isReactivating
                            ? "Ativar"
                            : config.inactivateLabel || "Inativar";
                        return (
                          <button
                            type="button"
                            className={`icon-button${isReactivating ? "" : " danger"}`}
                            onClick={() => handleInactivate(record)}
                            title={actionLabel}
                            aria-label={`${actionLabel} ${record.nome || record.nomeCompleto || record.nivel || record.descricao || config.singular}`}
                            disabled={config.teamManager && record.status === "ENCERRADO"}
                          >
                            {config.teamManager ? (
                              <Archive size={17} />
                            ) : isReactivating ? (
                              <RotateCcw size={17} />
                            ) : (
                              <Trash2 size={17} />
                            )}
                          </button>
                        );
                      })()}
                      {config.key === "projetos" && (
                        <button
                          type="button"
                          className="icon-button danger"
                          title="Excluir definitivamente"
                          aria-label={`Excluir definitivamente o projeto ${record.nome}`}
                          onClick={() => setDeletingProject(record)}
                        >
                          <Trash2 size={17} />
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
        pagina={paginacaoRegistros.pagina}
        totalPaginas={paginacaoRegistros.totalPaginas}
        totalItens={paginacaoRegistros.totalItens}
        inicio={paginacaoRegistros.inicio}
        fim={paginacaoRegistros.fim}
        onPageChange={paginacaoRegistros.setPagina}
        rotulo={`Páginas de ${config.title}`}
      />
    </div>
  );
}
