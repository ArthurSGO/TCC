/**
 * Listas dos formulários em memória, para os schemas Zod validarem cargo, departamento, nível e
 * papel sem consultar o banco a cada requisição. O opcoesCadastroService recarrega a cópia ao
 * subir a API, ao listar as opções e depois de cada alteração. Antes da primeira carga (e nos
 * testes sem banco) valem as listas iniciais de schemas/opcoesCadastro.js.
 */

import { z } from "zod";
import {
  cargosTi,
  departamentosTi,
  niveisRemuneracao,
  papeisProjeto,
} from "../schemas/opcoesCadastro.js";

export const TIPOS_OPCAO = ["CARGO", "DEPARTAMENTO", "NIVEL", "PAPEL"];

export const LISTAS_INICIAIS = {
  CARGO: cargosTi,
  DEPARTAMENTO: departamentosTi,
  NIVEL: niveisRemuneracao,
  PAPEL: papeisProjeto,
};

const montar = (linhas) =>
  Object.fromEntries(
    TIPOS_OPCAO.map((tipo) => {
      const doTipo = linhas
        .filter((linha) => linha.tipo === tipo)
        .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
      return [
        tipo,
        {
          todos: new Set(doTipo.map((linha) => linha.nome)),
          ativos: doTipo.filter((linha) => linha.ativo).map((linha) => linha.nome),
        },
      ];
    }),
  );

const iniciais = () =>
  montar(
    TIPOS_OPCAO.flatMap((tipo) =>
      LISTAS_INICIAIS[tipo].map((nome, indice) => ({ tipo, nome, ordem: indice, ativo: true })),
    ),
  );

let estado = iniciais();

export const catalogo = {
  // Opção cadastrada, ativa ou não: registros antigos continuam válidos depois de desativá-la.
  conhece: (tipo, nome) => estado[tipo].todos.has(nome),
  // Opções que aparecem nas listas dos formulários.
  ativos: (tipo) => [...estado[tipo].ativos],
  substituir(linhas) {
    estado = montar(linhas);
  },
  restaurarIniciais() {
    estado = iniciais();
  },
};

// Campo de formulário que precisa ser uma opção da lista (ex.: opcaoSchema("CARGO", "Selecione
// um cargo válido.")).
export const opcaoSchema = (tipo, message) =>
  z
    .string({ message })
    .trim()
    .refine((nome) => catalogo.conhece(tipo, nome), { message });
