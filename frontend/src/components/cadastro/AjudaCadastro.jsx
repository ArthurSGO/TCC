/**
 * Ajuda das telas de cadastro: textos de cada campo (config/cadastros.jsx) e as orientações do
 * cadastro aberto.
 */

import React from "react";
import { DialogoAjuda } from "../comum/DialogoAjuda.jsx";

export function AjudaCadastro({ config, isClient, gerenciaFinanceiro }) {
  return (
    <DialogoAjuda title={`Ajuda — ${config.title}`}>
      {config.fields
        .filter((field) => field.help)
        .map((field) => (
          <section key={field.name}>
            <h3>{field.label}</h3>
            <p>{field.help}</p>
          </section>
        ))}
      {isClient && (
        <section>
          <h3>Cadastro de clientes</h3>
          <p>
            Escolha Pessoa Física ou Pessoa Jurídica para abrir o cadastro. Para empresas, informe o
            CNPJ e consulte para preencher os dados, ou preencha manualmente. Confira os dados antes
            de salvar.
          </p>
          <p>
            E-mail e telefone não podem se repetir entre pessoas físicas. Contatos sem preenchimento
            continuam opcionais.
          </p>
        </section>
      )}
      {gerenciaFinanceiro && (
        <section>
          <h3>Configuração financeira</h3>
          <p>
            Use a ação Financeiro na lista para definir o nível, valor/hora e benefícios
            (informativos, fora do custo) de cada colaborador. Cargo e papel no projeto são
            definidos separadamente. A ajuda do painel financeiro explica as vigências e o
            histórico.
          </p>
        </section>
      )}
      {config.teamManager && (
        <section>
          <h3>Equipe do projeto</h3>
          <p>
            Na criação, selecione vários colaboradores e preencha papel e entrada. O projeto pode
            ser salvo sem equipe para planejamento; novas horas exigem ao menos um colaborador ativo
            com participação válida na data trabalhada.
          </p>
          <p>
            Use a ação Equipe na lista para vincular colaboradores, definir o papel e as datas de
            participação. A ajuda do painel de equipe explica as alterações de papel.
          </p>
        </section>
      )}
      {config.key === "remuneracoes" && (
        <section>
          <h3>Bonificação por papel</h3>
          <p>
            Os percentuais são definidos na seção Bonificação por papel no projeto, que possui sua
            própria ajuda.
          </p>
        </section>
      )}
      {!isClient && (
        <section>
          <h3>Cadastro e consulta</h3>
          <p>
            Preencha os campos e clique em Salvar. Use a busca e o filtro de status para localizar
            registros; a ação Editar carrega os dados no formulário.
          </p>
        </section>
      )}
    </DialogoAjuda>
  );
}
