/**
 * Funções do formulário genérico de cadastro (CadastroPage): formulário vazio, leitura das
 * colunas e montagem do corpo enviado à API.
 */

// Formulário vazio a partir da lista de campos do cadastro.
export function getInitialForm(fields, isEditing = false) {
  return fields.reduce((accumulator, field) => {
    if (field.hiddenOnCreate && !isEditing) {
      return accumulator;
    }

    accumulator[field.name] = field.defaultValue ?? "";
    return accumulator;
  }, {});
}

export function toInputDate(value) {
  if (!value) {
    return "";
  }

  return String(value).slice(0, 10);
}

export function readValue(item, column) {
  if (column.render) {
    return column.render(item);
  }

  return item[column.key] ?? "-";
}

// Monta o corpo enviado à API: converte números e datas e, na edição, manda só os
// campos alterados.
// Projetos finalizados: voltar para Ativo pede confirmação (Pausado volta direto).
export const PROJETO_FINALIZADO = { CANCELADO: "cancelado", ENCERRADO: "encerrado" };

export function buildPayload(fields, formData, isEditing, originalRecord) {
  return fields.reduce((payload, field) => {
    if (field.hiddenOnCreate && !isEditing) {
      return payload;
    }

    const value = formData[field.name];

    if (
      field.clearable &&
      isEditing &&
      (value === "" || value === null) &&
      originalRecord?.[field.name]
    ) {
      payload[field.name] = null;
      return payload;
    }

    if (value !== "" && value !== null && value !== undefined) {
      const parsedValue = field.parse ? field.parse(value) : value;
      if (isEditing && originalRecord) {
        const previous =
          field.type === "date"
            ? toInputDate(originalRecord[field.name])
            : originalRecord[field.name];
        if (
          field.parse
            ? Number(parsedValue) === Number(previous ?? NaN)
            : String(parsedValue) === String(previous ?? "")
        )
          return payload;
      }
      payload[field.name] = parsedValue;
    }

    return payload;
  }, {});
}
