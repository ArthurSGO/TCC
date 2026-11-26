/**
 * Rótulos e formatos comuns da tela de Premiação.
 */

export const categories = { DEV: "Dev", PO_SM: "PO/SM" };

export const failure = (error) =>
  error.response?.data?.errors?.[0]?.message ||
  error.response?.data?.message ||
  "Não foi possível concluir a operação.";

export const percent = (value) =>
  value == null
    ? "Indisponível"
    : `${Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
