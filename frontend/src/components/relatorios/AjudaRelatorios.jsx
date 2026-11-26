/**
 * Ajuda da tela de Relatórios.
 */

import React from "react";
import { DialogoAjuda } from "../comum/DialogoAjuda.jsx";

export function RelatoriosHelp() {
  return (
    <DialogoAjuda title="Ajuda — Relatórios">
      <section>
        <h3>Montar</h3>
        <p>
          Na mesma busca, escolha projetos ou clientes, o período e ao menos um bloco. Selecionar um
          cliente inclui seus projetos; seleções combinadas não repetem valores. Sem projetos
          escolhidos, entram todos os projetos com apontamentos ou tarefas no período, de qualquer
          estado. O período considera a data dos apontamentos.
        </p>
        <p>
          Em Personalizar conteúdo dá para dar um título, escrever observações, filtrar por equipe,
          colaborador, status do projeto e status das horas (por exemplo, só horas aprovadas e
          faturadas), ordenar projetos e clientes e escolher as colunas da tabela de projetos.
        </p>
      </section>
      <section>
        <h3>Prévia e histórico</h3>
        <p>
          Ver prévia calcula o relatório com os dados atuais, mas não grava nada. Confira os
          números: se algo estiver errado, ajuste e veja a prévia de novo, ou descarte. Só Salvar no
          histórico grava uma cópia dos dados, com autor, data, filtros e versão, e libera o PDF e o
          Excel. Se você mudar alguma escolha depois da prévia, é preciso ver a prévia de novo antes
          de salvar.
        </p>
        <p>
          Um relatório salvo não muda: alterações posteriores em horas, equipes ou valores não o
          afetam. Para ver os números atuais, monte outro.
        </p>
      </section>
      <section>
        <h3>Personalizar e usar como modelo</h3>
        <p>
          Em um relatório salvo, Personalizar relatório escolhe outros projetos e blocos e mostra
          uma nova prévia. Usar como modelo copia todas as escolhas para o formulário. Nos dois
          casos, o relatório original permanece preservado e o novo só é gravado ao salvar.
        </p>
      </section>
      <section>
        <h3>Baixar</h3>
        <p>
          Baixar PDF e Baixar Excel geram o arquivo a partir da cópia gravada, com os mesmos números
          da tela, o título, as observações, os blocos e as colunas escolhidas. O nome do arquivo
          traz o número do relatório, os clientes ou projetos e o período.
        </p>
      </section>
      <section>
        <h3>Números</h3>
        <p>
          Os valores seguem as mesmas fórmulas do Dashboard Geral. Com período, equipe, colaborador
          ou só parte dos status das horas, a assertividade do orçamento fica indisponível, porque o
          orçamento integral não se compara com o custo de parte do projeto. O relatório contém
          custos internos e é de uso interno.
        </p>
      </section>
    </DialogoAjuda>
  );
}
