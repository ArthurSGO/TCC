-- Listas dos formulários editáveis: cargos, departamentos, níveis de remuneração e papéis.
-- Começa com as listas que eram fixas no código e acrescenta, no fim, qualquer valor que os
-- cadastros já usem e não esteja nelas, para nenhum registro existente ficar sem opção.

CREATE TYPE "TipoOpcaoCadastro" AS ENUM ('CARGO', 'DEPARTAMENTO', 'NIVEL', 'PAPEL');

CREATE TABLE "opcoes_cadastro" (
  "id" SERIAL NOT NULL,
  "tipo" "TipoOpcaoCadastro" NOT NULL,
  "nome" VARCHAR(255) NOT NULL,
  "ordem" INTEGER NOT NULL,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "opcoes_cadastro_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "opcoes_cadastro_nome_check" CHECK (btrim("nome") <> '')
);

CREATE UNIQUE INDEX "opcoes_cadastro_tipo_nome_key" ON "opcoes_cadastro"("tipo", "nome");
CREATE INDEX "opcoes_cadastro_tipo_ordem_idx" ON "opcoes_cadastro"("tipo", "ordem");

INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt") VALUES
  ('CARGO', 'Product Owner', 1, CURRENT_TIMESTAMP),
  ('CARGO', 'Scrum Master', 2, CURRENT_TIMESTAMP),
  ('CARGO', 'Gerente de Projeto', 3, CURRENT_TIMESTAMP),
  ('CARGO', 'Tech Lead', 4, CURRENT_TIMESTAMP),
  ('CARGO', 'Líder Técnico', 5, CURRENT_TIMESTAMP),
  ('CARGO', 'Arquiteto de Software', 6, CURRENT_TIMESTAMP),
  ('CARGO', 'Analista de Sistemas', 7, CURRENT_TIMESTAMP),
  ('CARGO', 'Analista de Negócios', 8, CURRENT_TIMESTAMP),
  ('CARGO', 'Analista de Produto', 9, CURRENT_TIMESTAMP),
  ('CARGO', 'Desenvolvedor Full Stack', 10, CURRENT_TIMESTAMP),
  ('CARGO', 'Desenvolvedor Back-end', 11, CURRENT_TIMESTAMP),
  ('CARGO', 'Desenvolvedor Front-end', 12, CURRENT_TIMESTAMP),
  ('CARGO', 'Desenvolvedor Mobile', 13, CURRENT_TIMESTAMP),
  ('CARGO', 'Programador', 14, CURRENT_TIMESTAMP),
  ('CARGO', 'QA', 15, CURRENT_TIMESTAMP),
  ('CARGO', 'UI/UX Designer', 16, CURRENT_TIMESTAMP),
  ('CARGO', 'DevOps', 17, CURRENT_TIMESTAMP),
  ('CARGO', 'Engenheiro de Dados', 18, CURRENT_TIMESTAMP),
  ('CARGO', 'DBA', 19, CURRENT_TIMESTAMP),
  ('CARGO', 'Especialista em Segurança', 20, CURRENT_TIMESTAMP),
  ('CARGO', 'Suporte Técnico', 21, CURRENT_TIMESTAMP);
INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt") VALUES
  ('DEPARTAMENTO', 'Tecnologia', 1, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Produto', 2, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Desenvolvimento', 3, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Qualidade', 4, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Dados', 5, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Infraestrutura', 6, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Segurança da Informação', 7, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Suporte', 8, CURRENT_TIMESTAMP),
  ('DEPARTAMENTO', 'Design', 9, CURRENT_TIMESTAMP);
INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt") VALUES
  ('NIVEL', 'Trainee I', 1, CURRENT_TIMESTAMP),
  ('NIVEL', 'Trainee II', 2, CURRENT_TIMESTAMP),
  ('NIVEL', 'Trainee III', 3, CURRENT_TIMESTAMP),
  ('NIVEL', 'Trainee IV', 4, CURRENT_TIMESTAMP),
  ('NIVEL', 'Trainee V', 5, CURRENT_TIMESTAMP),
  ('NIVEL', 'Júnior I', 6, CURRENT_TIMESTAMP),
  ('NIVEL', 'Júnior II', 7, CURRENT_TIMESTAMP),
  ('NIVEL', 'Júnior III', 8, CURRENT_TIMESTAMP),
  ('NIVEL', 'Júnior IV', 9, CURRENT_TIMESTAMP),
  ('NIVEL', 'Júnior V', 10, CURRENT_TIMESTAMP),
  ('NIVEL', 'Pleno I', 11, CURRENT_TIMESTAMP),
  ('NIVEL', 'Pleno II', 12, CURRENT_TIMESTAMP),
  ('NIVEL', 'Pleno III', 13, CURRENT_TIMESTAMP),
  ('NIVEL', 'Pleno IV', 14, CURRENT_TIMESTAMP),
  ('NIVEL', 'Pleno V', 15, CURRENT_TIMESTAMP),
  ('NIVEL', 'Sênior I', 16, CURRENT_TIMESTAMP),
  ('NIVEL', 'Sênior II', 17, CURRENT_TIMESTAMP),
  ('NIVEL', 'Sênior III', 18, CURRENT_TIMESTAMP),
  ('NIVEL', 'Sênior IV', 19, CURRENT_TIMESTAMP),
  ('NIVEL', 'Sênior V', 20, CURRENT_TIMESTAMP);
INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt") VALUES
  ('PAPEL', 'Dev', 1, CURRENT_TIMESTAMP),
  ('PAPEL', 'Product Owner', 2, CURRENT_TIMESTAMP),
  ('PAPEL', 'Scrum Master', 3, CURRENT_TIMESTAMP),
  ('PAPEL', 'Tech Lead', 4, CURRENT_TIMESTAMP),
  ('PAPEL', 'Líder Técnico', 5, CURRENT_TIMESTAMP),
  ('PAPEL', 'QA', 6, CURRENT_TIMESTAMP),
  ('PAPEL', 'UI/UX Designer', 7, CURRENT_TIMESTAMP),
  ('PAPEL', 'DevOps', 8, CURRENT_TIMESTAMP),
  ('PAPEL', 'Gerente de Projeto', 9, CURRENT_TIMESTAMP),
  ('PAPEL', 'Arquiteto de Software', 10, CURRENT_TIMESTAMP),
  ('PAPEL', 'Analista de Sistemas', 11, CURRENT_TIMESTAMP),
  ('PAPEL', 'Analista de Negócios', 12, CURRENT_TIMESTAMP),
  ('PAPEL', 'Analista de Produto', 13, CURRENT_TIMESTAMP),
  ('PAPEL', 'Desenvolvedor Full Stack', 14, CURRENT_TIMESTAMP),
  ('PAPEL', 'Desenvolvedor Back-end', 15, CURRENT_TIMESTAMP),
  ('PAPEL', 'Desenvolvedor Front-end', 16, CURRENT_TIMESTAMP),
  ('PAPEL', 'Desenvolvedor Mobile', 17, CURRENT_TIMESTAMP),
  ('PAPEL', 'Programador', 18, CURRENT_TIMESTAMP),
  ('PAPEL', 'Engenheiro de Dados', 19, CURRENT_TIMESTAMP),
  ('PAPEL', 'DBA', 20, CURRENT_TIMESTAMP),
  ('PAPEL', 'Especialista em Segurança', 21, CURRENT_TIMESTAMP),
  ('PAPEL', 'Suporte Técnico', 22, CURRENT_TIMESTAMP);

INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt")
SELECT 'CARGO', u.nome, 1000 + row_number() OVER (ORDER BY u.nome), CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "cargo" FROM "colaboradores") AS u(nome)
WHERE btrim(u.nome) <> ''
ON CONFLICT ("tipo", "nome") DO NOTHING;
INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt")
SELECT 'DEPARTAMENTO', u.nome, 1000 + row_number() OVER (ORDER BY u.nome), CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "departamento" FROM "colaboradores") AS u(nome)
WHERE btrim(u.nome) <> ''
ON CONFLICT ("tipo", "nome") DO NOTHING;
INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt")
SELECT 'NIVEL', u.nome, 1000 + row_number() OVER (ORDER BY u.nome), CURRENT_TIMESTAMP
FROM (SELECT "nivel" FROM "itens_tabela_remuneracao" UNION SELECT "nivelAplicado" FROM "configuracoes_financeiras") AS u(nome)
WHERE btrim(u.nome) <> ''
ON CONFLICT ("tipo", "nome") DO NOTHING;
INSERT INTO "opcoes_cadastro" ("tipo", "nome", "ordem", "updatedAt")
SELECT 'PAPEL', u.nome, 1000 + row_number() OVER (ORDER BY u.nome), CURRENT_TIMESTAMP
FROM (SELECT "papel" FROM "projetos_colaboradores" UNION SELECT "papel" FROM "bonificacoes_papeis") AS u(nome)
WHERE btrim(u.nome) <> ''
ON CONFLICT ("tipo", "nome") DO NOTHING;
