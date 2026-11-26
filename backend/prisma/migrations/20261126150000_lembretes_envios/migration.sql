-- Registro dos lembretes semanais de lançamento de horas (um por colaborador e semana).

-- CreateTable
CREATE TABLE "lembretes_envios" (
    "id" SERIAL NOT NULL,
    "semana" DATE NOT NULL,
    "colaboradorId" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "horas" DECIMAL(6,2) NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lembretes_envios_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lembretes_envios_semana_colaboradorId_key" ON "lembretes_envios"("semana", "colaboradorId");

-- AddForeignKey
ALTER TABLE "lembretes_envios" ADD CONSTRAINT "lembretes_envios_colaboradorId_fkey" FOREIGN KEY ("colaboradorId") REFERENCES "colaboradores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
