/**
 * [SEGURANCA] Libera a rota só para os perfis informados (ver enum PerfilUsuario no schema.prisma).
 * Roda depois do autenticar, que preenche request.user.perfil. Outro perfil recebe 403.
 */

export const PERFIS = ["ADMINISTRADOR", "GESTOR", "FINANCEIRO", "COLABORADOR"];
// Perfis que veem os dados salariais (tabela de remuneração, vigências e valor/hora).
export const PERFIS_SALARIOS = ["ADMINISTRADOR", "FINANCEIRO"];
export const podeVerSalarios = (user) => PERFIS_SALARIOS.includes(user?.perfil);

export function permitirPerfis(...perfis) {
  return (request, response, next) => {
    if (perfis.includes(request.user?.perfil)) return next();
    response.status(403).json({ message: "Seu perfil não tem acesso a esta área." });
  };
}
