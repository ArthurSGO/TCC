/**
 * Listas dos formulários editáveis: cargos, departamentos, níveis de remuneração e papéis.
 * Os cadastros guardam o nome da opção, então uma opção em uso não pode ser renomeada nem
 * excluída; desativada, ela sai das listas dos formulários, mas os registros que a usam
 * continuam válidos. Toda alteração recarrega a cópia em memória usada na validação.
 */

import { opcoesCadastroRepository as repositorio } from "../repositories/opcoesCadastroRepository.js";
import { catalogo, LISTAS_INICIAIS, TIPOS_OPCAO } from "../utils/catalogoCadastro.js";
import { ErroHttp } from "../utils/ErroHttp.js";

export const ROTULOS_OPCAO = {
  CARGO: "Cargos",
  DEPARTAMENTO: "Departamentos",
  NIVEL: "Níveis de remuneração",
  PAPEL: "Papéis no projeto",
};

async function carregarCatalogo() {
  catalogo.substituir(await repositorio.findAll());
}

async function opcaoExistente(id) {
  const opcao = await repositorio.findById(id);
  if (!opcao) throw new ErroHttp(404, "Opção não encontrada.");
  return opcao;
}

async function conferirNomeLivre(tipo, nome, excetoId) {
  if (await repositorio.findMesmoNome(tipo, nome, excetoId))
    throw new ErroHttp(409, `Já existe "${nome}" em ${ROTULOS_OPCAO[tipo].toLowerCase()}.`);
}

export const opcoesCadastroService = {
  // Ao subir a API: garante as listas no banco (inclusive valores já usados nos cadastros) e
  // carrega a cópia em memória.
  async preparar() {
    await repositorio.preencherSeVazio(LISTAS_INICIAIS);
    await repositorio.incluirUsados(await repositorio.usos());
    await carregarCatalogo();
  },

  // Listas ativas, no formato que os formulários já usavam. `funcoes` é um alias antigo de cargos.
  async listasAtivas() {
    await carregarCatalogo();
    const cargos = catalogo.ativos("CARGO");
    return {
      cargos,
      niveisRemuneracao: catalogo.ativos("NIVEL"),
      papeisProjeto: catalogo.ativos("PAPEL"),
      departamentos: catalogo.ativos("DEPARTAMENTO"),
      funcoes: cargos,
    };
  },

  async papeisAtivos() {
    await carregarCatalogo();
    return catalogo.ativos("PAPEL");
  },

  // Tela de administração: todas as opções, por lista, com quantos registros usam cada uma.
  async listarParaGestao() {
    const [opcoes, usos] = await Promise.all([repositorio.findAll(), repositorio.usos()]);
    catalogo.substituir(opcoes);
    return TIPOS_OPCAO.map((tipo) => ({
      tipo,
      rotulo: ROTULOS_OPCAO[tipo],
      opcoes: opcoes
        .filter((opcao) => opcao.tipo === tipo)
        .map((opcao) => ({ ...opcao, emUso: usos[tipo].get(opcao.nome) ?? 0 })),
    }));
  },

  async criar({ tipo, nome }) {
    await conferirNomeLivre(tipo, nome);
    const criada = await repositorio.create({ tipo, nome });
    await carregarCatalogo();
    return { ...criada, emUso: 0 };
  },

  async atualizar(id, { nome, ativo }) {
    const opcao = await opcaoExistente(id);
    const dados = {};
    if (nome !== undefined && nome !== opcao.nome) {
      const emUso = await repositorio.usosDe(opcao.tipo, opcao.nome);
      if (emUso)
        throw new ErroHttp(
          409,
          `"${opcao.nome}" já é usado em ${emUso} ${emUso === 1 ? "cadastro" : "cadastros"} e não pode ser renomeado. Crie uma opção nova e desative esta.`,
        );
      await conferirNomeLivre(opcao.tipo, nome, id);
      dados.nome = nome;
    }
    if (ativo !== undefined) dados.ativo = ativo;
    const atualizada = Object.keys(dados).length ? await repositorio.update(id, dados) : opcao;
    await carregarCatalogo();
    return { ...atualizada, emUso: await repositorio.usosDe(atualizada.tipo, atualizada.nome) };
  },

  async mover(id, direcao) {
    const opcao = await opcaoExistente(id);
    await repositorio.mover(opcao, direcao);
    await carregarCatalogo();
  },

  async excluir(id) {
    const opcao = await opcaoExistente(id);
    const emUso = await repositorio.usosDe(opcao.tipo, opcao.nome);
    if (emUso)
      throw new ErroHttp(
        409,
        `"${opcao.nome}" é usado em ${emUso} ${emUso === 1 ? "cadastro" : "cadastros"} e não pode ser excluído. Desative a opção para tirá-la das listas.`,
      );
    await repositorio.delete(id);
    await carregarCatalogo();
  },
};
