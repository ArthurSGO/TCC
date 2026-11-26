-- Índices por período nos apontamentos (dashboard, relatórios e premiação filtram por data).
-- Os índices compostos começam pelo projeto/colaborador e substituem os índices simples.

-- DropIndex
DROP INDEX "apontamentos_horas_colaboradorId_idx";

-- DropIndex
DROP INDEX "apontamentos_horas_projetoId_idx";

-- CreateIndex
CREATE INDEX "apontamentos_horas_data_idx" ON "apontamentos_horas"("data");

-- CreateIndex
CREATE INDEX "apontamentos_horas_projetoId_data_idx" ON "apontamentos_horas"("projetoId", "data");

-- CreateIndex
CREATE INDEX "apontamentos_horas_colaboradorId_data_idx" ON "apontamentos_horas"("colaboradorId", "data");
