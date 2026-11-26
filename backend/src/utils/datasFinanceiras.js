/**
 * Datas financeiras sempre como dia (AAAA-MM-DD) em UTC, para vigências e apontamentos não mudarem
 * de dia por causa do fuso horário.
 */

import { hojeNoFuso } from "./empresa.js";

export const financeDay = (value) => new Date(value).toISOString().slice(0, 10);
export const financeDate = (value) => new Date(`${financeDay(value)}T00:00:00.000Z`);
export const previousFinanceDay = (value) => new Date(financeDate(value).getTime() - 86400000);
// Dia de hoje no fuso da empresa (EMPRESA_FUSO), guardado como meia-noite UTC.
export const todayFinanceDate = () => new Date(`${hojeNoFuso()}T00:00:00.000Z`);
