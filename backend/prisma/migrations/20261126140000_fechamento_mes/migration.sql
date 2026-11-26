-- Fechamento do mês: trava lançamentos, edições e exclusões de horas com data num mês fechado.
-- Mudar só o status (aprovar, faturar ou voltar para Aprovado) continua liberado.

-- CreateTable
CREATE TABLE "fechamentos_mes" (
    "competencia" VARCHAR(7) NOT NULL,
    "fechadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechadoPorId" INTEGER,
    "reabertoEm" TIMESTAMP(3),
    "reabertoPorId" INTEGER,

    CONSTRAINT "fechamentos_mes_pkey" PRIMARY KEY ("competencia"),
    CONSTRAINT "fechamentos_mes_competencia_check" CHECK ("competencia" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

-- AddForeignKey
ALTER TABLE "fechamentos_mes" ADD CONSTRAINT "fechamentos_mes_fechadoPorId_fkey" FOREIGN KEY ("fechadoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fechamentos_mes" ADD CONSTRAINT "fechamentos_mes_reabertoPorId_fkey" FOREIGN KEY ("reabertoPorId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Trava das horas em mês fechado. Vale para todos os caminhos (telas, Minhas horas, importação).
CREATE FUNCTION trava_mes_fechado() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  mes TEXT;
BEGIN
  IF TG_OP = 'UPDATE' AND ROW(NEW."colaboradorId", NEW."projetoId", NEW."tarefaId", NEW.data, NEW.horas, NEW.descricao)
      IS NOT DISTINCT FROM ROW(OLD."colaboradorId", OLD."projetoId", OLD."tarefaId", OLD.data, OLD.horas, OLD.descricao) THEN
    RETURN NEW;
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    mes := to_char(OLD.data, 'YYYY-MM');
    IF EXISTS (SELECT 1 FROM "fechamentos_mes" WHERE "competencia" = mes AND "reabertoEm" IS NULL) THEN
      RAISE EXCEPTION 'CODEBI_MES_FECHADO: %', mes;
    END IF;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    mes := to_char(NEW.data, 'YYYY-MM');
    IF EXISTS (SELECT 1 FROM "fechamentos_mes" WHERE "competencia" = mes AND "reabertoEm" IS NULL) THEN
      RAISE EXCEPTION 'CODEBI_MES_FECHADO: %', mes;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER mes_fechado_trava BEFORE INSERT OR UPDATE OR DELETE ON "apontamentos_horas"
FOR EACH ROW EXECUTE FUNCTION trava_mes_fechado();
