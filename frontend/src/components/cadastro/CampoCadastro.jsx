/**
 * Um campo do formulário de cadastro: texto, número, data, seleção da lista de cadastro, cliente,
 * projeto, tarefa, colaborador, CEP (com consulta) e CNPJ (com consulta). O estado e os
 * carregamentos ficam no CadastroPage, que passa tudo em `contexto`.
 */

import React from "react";
import { SelecaoComBusca } from "../comum/SelecaoComBusca.jsx";
import { TextoAutoAjustavel } from "../comum/TextoAutoAjustavel.jsx";

export function CampoCadastro({ field, contexto }) {
  const {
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
  } = contexto;
  const commonProps = {
    id: field.name,
    name: field.name,
    inputMode: field.inputMode,
    pattern: field.pattern,
    value: formData[field.name] ?? "",
    required: field.required || (field.requiredOnCreate && !isEditing),
    "aria-invalid": Boolean(fieldErrors[field.name]),
    "aria-describedby": fieldErrors[field.name] ? `${field.name}-error` : undefined,
    disabled: consultingCnpj || saving,
    onChange: (event) => {
      const raw = field.noNumbers ? event.target.value.replace(/\p{N}/gu, "") : event.target.value;
      const value = field.format ? field.format(raw) : raw;
      setFieldErrors((current) => ({ ...current, [field.name]: "" }));
      setFormData((current) => ({ ...current, [field.name]: value }));
      if (isClient && field.name === "cep") handleCepChange(value);
    },
  };

  if (field.name === "cnpj" && config.cnpjLookup) {
    return (
      <div className="cnpj-input-row">
        <input
          {...commonProps}
          type="text"
          maxLength={field.maxLength}
          placeholder={field.placeholder}
        />
        <button
          type="button"
          className="secondary-button"
          onClick={handleCnpjLookup}
          disabled={consultingCnpj || saving}
          aria-label="Consultar CNPJ"
        >
          {consultingCnpj ? "Consultando…" : "Consultar CNPJ"}
        </button>
      </div>
    );
  }

  if (isClient && field.name === "cep") {
    return (
      <div className="cep-input">
        <input
          {...commonProps}
          type="text"
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          aria-describedby={cepFeedback ? "cep-feedback" : undefined}
          aria-busy={consultingCep}
        />
        {cepFeedback && (
          <small id="cep-feedback" className="field-help" role="status">
            {cepFeedback}
          </small>
        )}
      </div>
    );
  }

  if (field.type === "catalog-select") {
    const options = catalog[field.catalog] || [];
    const original = isEditing ? String(originalRecord?.[field.name] ?? "") : "";
    const legacy = original && !options.includes(original) ? [original] : [];
    return (
      <select
        {...commonProps}
        disabled={
          commonProps.disabled ||
          loadingOptions.catalog ||
          Boolean(optionErrors.catalog) ||
          (options.length === 0 && !legacy.length)
        }
      >
        <option value="">Selecione...</option>
        {legacy.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "select") {
    return (
      <select {...commonProps}>
        {field.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "cliente") {
    const clienteOptions = clientes
      .filter((cliente) => cliente.status === "ATIVO")
      .map((cliente) => ({
        value: String(cliente.id),
        label: cliente.nome,
      }));
    if (
      originalRecord?.clienteId &&
      !clienteOptions.some((option) => option.value === String(originalRecord.clienteId))
    )
      clienteOptions.push({
        value: String(originalRecord.clienteId),
        label: `${originalRecord.cliente?.nome || "Cliente do projeto"}${originalRecord.cliente?.status === "INATIVO" ? " (inativo)" : " (vínculo atual)"}`,
      });

    return (
      <SelecaoComBusca
        id={field.name}
        name={field.name}
        options={clienteOptions}
        value={formData[field.name] ?? ""}
        onChange={commonProps.onChange}
        placeholder="Buscar cliente..."
        required={field.required}
        error={fieldErrors[field.name]}
        disabled={saving || loadingOptions.clientes || Boolean(optionErrors.clientes)}
      />
    );
  }

  if (field.type === "projeto") {
    const projetoOptions = projetos.map((projeto) => ({
      value: String(projeto.id),
      label: projeto.nome,
    }));
    if (
      originalRecord?.projetoId &&
      !projetoOptions.some((option) => option.value === String(originalRecord.projetoId))
    )
      projetoOptions.push({
        value: String(originalRecord.projetoId),
        label: originalRecord.projeto?.nome || "Projeto do registro",
      });

    return (
      <SelecaoComBusca
        id={field.name}
        name={field.name}
        options={projetoOptions}
        value={formData[field.name] ?? ""}
        onChange={(event) => {
          commonProps.onChange(event);
          setFormData((current) => ({ ...current, tarefaId: "" }));
        }}
        placeholder="Buscar projeto..."
        required={field.required}
        error={fieldErrors[field.name]}
        disabled={saving || loadingOptions.projetos || Boolean(optionErrors.projetos)}
      />
    );
  }

  if (field.type === "tarefa") {
    const tarefaOptions = [
      { value: "", label: "Sem tarefa" },
      ...tarefas
        .filter((task) => task.statusRegistro === "ATIVO" || task.id === originalRecord?.tarefaId)
        .map((task) => ({
          value: String(task.id),
          label: `${task.titulo}${task.statusRegistro === "INATIVO" ? " (arquivada)" : ""}`,
        })),
    ];

    return (
      <SelecaoComBusca
        id={field.name}
        name={field.name}
        options={tarefaOptions}
        value={formData[field.name] ?? ""}
        onChange={commonProps.onChange}
        placeholder={loadingTarefas ? "Carregando tarefas…" : "Sem tarefa"}
        required={field.required}
        error={fieldErrors[field.name]}
        disabled={saving || loadingTarefas || !formData.projetoId || Boolean(taskLoadError)}
      />
    );
  }

  if (field.type === "colaborador") {
    const colaboradorOptions = colaboradores.map((colaborador) => ({
      value: String(colaborador.id),
      label: colaborador.nomeCompleto,
    }));
    if (
      originalRecord?.colaboradorId &&
      !colaboradorOptions.some((option) => option.value === String(originalRecord.colaboradorId))
    )
      colaboradorOptions.push({
        value: String(originalRecord.colaboradorId),
        label: originalRecord.colaborador?.nomeCompleto || "Colaborador do registro",
      });

    return (
      <SelecaoComBusca
        id={field.name}
        name={field.name}
        options={colaboradorOptions}
        value={formData[field.name] ?? ""}
        onChange={commonProps.onChange}
        placeholder="Buscar colaborador..."
        required={field.required}
        error={fieldErrors[field.name]}
        disabled={saving || loadingOptions.colaboradores || Boolean(optionErrors.colaboradores)}
      />
    );
  }

  if (field.type === "texto-longo") {
    return (
      <TextoAutoAjustavel
        {...commonProps}
        className="texto-auto"
        maxLength={field.maxLength}
        placeholder={field.placeholder}
      />
    );
  }

  return (
    <input
      {...commonProps}
      type={field.type}
      maxLength={field.maxLength || (config.cnpjLookup ? 255 : undefined)}
      min={field.min}
      step={field.step}
      placeholder={field.placeholder}
    />
  );
}
