/**
 * [SEGURANCA] Libera a rota só para os perfis informados (ver enum PerfilUsuario no schema.prisma).
 * Roda depois do autenticar, que preenche request.user.perfil. Outro perfil recebe 403.
 */

export const PERFIS = ["ADMINISTRADOR", "GESTOR", "COLABORADOR"];

export function permitirPerfis(...perfis) {
  return (request, response, next) => {
    if (perfis.includes(request.user?.perfil)) return next();
    response.status(403).json({ message: "Seu perfil não tem acesso a esta área." });
  };
}
