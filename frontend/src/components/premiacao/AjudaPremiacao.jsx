/**
 * Ajuda da tela de Premiação: categorias, regras, faixas e fluxo da avaliação.
 */

import React from "react";
import { DialogoAjuda } from "../comum/DialogoAjuda.jsx";

export function AwardsHelp() {
  return (
    <DialogoAjuda title="Ajuda — Premiação">
      <section>
        <h3>Regras e categorias</h3>
        <p>
          Premiação é um módulo adicional de demonstração. Dev e PO/SM têm critérios separados,
          oferecidos como modelo de exemplo do sistema, montado a partir de uma planilha de
          avaliação usada no levantamento. Não representam a política de uma empresa real. Os
          modelos começam com 10 pontos. Cada critério marcado como ocorrência desconta sua dedução
          uma única vez na avaliação mensal, independentemente da quantidade de tarefas. Não
          aplicável não desconta e exige justificativa.
        </p>
        <p>
          Ao publicar uma versão, a empresa ajusta a pontuação inicial, as deduções e as faixas.
          Abaixo de cada critério aparece onde conferi-lo antes de marcar a resposta.
        </p>
        <p>
          Publicar cria uma versão imutável das regras. Alterações usam outra versão, com nome que
          identifique a revisão. As avaliações existentes conservam suas regras e deduções.
        </p>
      </section>
      <section>
        <h3>Nota e percentual</h3>
        <p>
          Nota final = pontuação-base − deduções dos critérios com ocorrência. Sem conferência de
          todos os critérios, a nota é provisória. A nota pode ser negativa: não há piso presumido.
        </p>
        <p>
          As faixas de conversão da nota começam vazias: o sistema não presume percentuais.
          Configure limites inclusivos, sem sobreposição; notas não cobertas ficam sem percentual
          automático. Os percentuais e as faixas são definidos pela empresa.
        </p>
        <p>
          Informe o percentual-base de premiação desta pessoa e competência, com a origem nas
          observações. Exemplo apenas de cálculo: base 5% × elegibilidade 80% = premiação final 4%.
          Não é um valor em reais. Se necessário, informe a elegibilidade manualmente, com
          justificativa e origem; ela prevalece sobre as faixas. Campo vazio é diferente de zero.
        </p>
        <p>
          Concluir preserva a nota conferida mesmo se faltar configuração do percentual. Nesse caso
          o percentual continua indisponível. Esta tela não comprova pagamento e não altera o bônus
          por papel nem os custos dos projetos.
        </p>
      </section>
      <section>
        <h3>Conferência e contexto</h3>
        <p>
          Escolha explicitamente pessoa, competência, categoria e projetos. Sprints são opcionais:
          nenhuma selecionada inclui todas as sprints e tarefas sem sprint dos projetos. Selecionar
          sprints restringe o contexto a elas. Em PO/SM, selecione os projetos sob gestão; não se
          presume que todas as tarefas sejam de execução dessa pessoa.
        </p>
        <p>
          Salvar o rascunho consulta os dados atuais e preserva uma cópia da base de conferência com
          data, projetos, sprints, papéis e tarefas. As respostas continuam manuais; os indicadores
          não comprovam autoria de erro, atraso, notificação ou ausência. Estimativas de Dev usam o
          contexto integral das tarefas compartilhadas, sem dividir a estimativa entre responsáveis.
        </p>
        <p>
          Os indicadores seguem o dashboard: tarefas concluídas comparáveis exigem estimativa e
          todas as horas dentro do mês; tarefas sem datas/horas no mês podem ficar fora. Correções
          por horas não equivalem à quantidade de tarefas de correção ou ao tempo da tarefa
          original. Confira o contexto antes de marcar cada critério.
        </p>
        <p>
          Após salvar, confira a base e conclua. Avaliação concluída é imutável. Reavaliar cria
          outra versão da mesma pessoa, competência e categoria, mantém o histórico e exige nova
          conferência. A versão anterior permanece visível no histórico. Duas sessões não podem
          sobrescrever silenciosamente o mesmo rascunho.
        </p>
      </section>
    </DialogoAjuda>
  );
}

// Componente da tela.
