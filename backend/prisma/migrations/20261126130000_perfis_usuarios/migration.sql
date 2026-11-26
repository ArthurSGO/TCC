-- Perfis de acesso e vínculo do usuário com o cadastro de colaborador.
-- Contas existentes continuam com acesso total (ADMINISTRADOR).

-- CreateEnum
CREATE TYPE "PerfilUsuario" AS ENUM ('ADMINISTRADOR', 'GESTOR', 'COLABORADOR');

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "colaboradorId" INTEGER,
ADD COLUMN     "perfil" "PerfilUsuario" NOT NULL DEFAULT 'ADMINISTRADOR';

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_colaboradorId_key" ON "usuarios"("colaboradorId");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_colaboradorId_fkey" FOREIGN KEY ("colaboradorId") REFERENCES "colaboradores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- O perfil COLABORADOR só funciona com o vínculo ao cadastro de colaborador.
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_colaborador_vinculado_check" CHECK ("perfil" <> 'COLABORADOR' OR "colaboradorId" IS NOT NULL);
