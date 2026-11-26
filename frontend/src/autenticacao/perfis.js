/**
 * [SEGURANCA] Perfis de acesso no front (a API confere tudo de novo em cada rota).
 */

export const PERFIS = [
  {
    value: "ADMINISTRADOR",
    label: "Administrador",
    descricao: "Acesso a tudo, inclusive a esta tela de usuários.",
  },
  {
    value: "FINANCEIRO",
    label: "Financeiro",
    descricao: "Acesso a tudo, inclusive remuneração e valor/hora, menos à gestão de usuários.",
  },
  {
    value: "GESTOR",
    label: "Gestor",
    descricao:
      "Projetos, horas, dashboards e relatórios, sem remuneração nem valor/hora (os custos continuam visíveis).",
  },
  {
    value: "COLABORADOR",
    label: "Colaborador",
    descricao: "Só lança e consulta as próprias horas em Minhas horas.",
  },
];

export const rotuloPerfil = (perfil) =>
  PERFIS.find((item) => item.value === perfil)?.label ?? perfil;

// Quem vê a tabela de remuneração, as vigências de cada colaborador e o valor/hora.
export const podeVerSalarios = (user) => ["ADMINISTRADOR", "FINANCEIRO"].includes(user?.perfil);
