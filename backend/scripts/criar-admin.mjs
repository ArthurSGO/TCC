// Cria a primeira conta de Administrador de uma instalação nova e mostra o link para ela criar a
// própria senha (uso único, 30 minutos). Recusa login ou e-mail já cadastrados.
// Uso, na pasta backend: pnpm run admin:criar <usuario> <email>
// No servidor (docker-compose.producao.yml):
//   docker compose -f docker-compose.producao.yml --env-file .env.producao exec api \
//     node scripts/criar-admin.mjs <usuario> <email>
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import prisma from "../src/config/prisma.js";
import { env } from "../src/config/env.js";
import { usuarioCreateSchema } from "../src/schemas/usuariosSchemas.js";
import { senhaService, VALIDADE_LINK_MINUTOS } from "../src/services/senhaService.js";
import { dataHoraNoFuso } from "../src/utils/empresa.js";

const [nomeUsuario, email] = process.argv.slice(2).filter((arg) => arg !== "--");

try {
  if (!nomeUsuario || !email)
    throw new Error(
      "Informe o usuário e o e-mail. Exemplo: pnpm run admin:criar admin ti@empresa.com",
    );
  const dados = usuarioCreateSchema.parse({ nomeUsuario, email, perfil: "ADMINISTRADOR" });
  const existente = await prisma.usuario.findFirst({
    where: {
      OR: [
        { nomeUsuario: { equals: dados.nomeUsuario, mode: "insensitive" } },
        { email: { equals: dados.email, mode: "insensitive" } },
      ],
    },
  });
  if (existente) throw new Error("Já existe uma conta com esse usuário ou e-mail.");
  // Senha aleatória que ninguém conhece: a pessoa define a dela pelo link.
  const senhaHash = await bcrypt.hash(randomBytes(32).toString("base64url"), 10);
  await prisma.usuario.create({
    data: {
      nomeUsuario: dados.nomeUsuario,
      email: dados.email,
      perfil: "ADMINISTRADOR",
      senhaHash,
    },
  });
  const { expiraEm, link } = await senhaService.gerarLink(dados.nomeUsuario, {
    frontendUrl: env.frontendUrl,
  });
  console.log(`Administrador "${dados.nomeUsuario}" criado.`);
  console.log(
    `Link para criar a senha (uso único, vale ${VALIDADE_LINK_MINUTOS} min, até ${dataHoraNoFuso(expiraEm)}):`,
  );
  console.log(link);
} catch (error) {
  console.error(error.issues?.[0]?.message ?? error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
