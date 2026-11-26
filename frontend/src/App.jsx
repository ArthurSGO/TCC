/**
 * Estrutura do front: provedores de tema e login, rotas de cada tela (React Router) e
 * o layout autenticado (menu lateral, barra superior e conteúdo).
 */

import React, { Suspense, lazy, useState } from "react";
import { NavLink, Navigate, Route, Routes, Outlet, useLocation } from "react-router-dom";
import {
  ChartNoAxesCombined,
  DatabaseZap,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  ListTodo,
  Award,
  FileUp,
  UserRoundSearch,
  FileChartColumn,
  Clock3,
  UserCog,
  ListChecks,
  CheckCheck,
  CalendarCheck,
} from "lucide-react";
import { resources } from "./config/cadastros.jsx";
import { AutenticacaoProvider, useAutenticacao } from "./autenticacao/AutenticacaoContext.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { RedefinirSenhaPage } from "./pages/RedefinirSenhaPage.jsx";
import { EsqueciSenhaPage } from "./pages/EsqueciSenhaPage.jsx";
import { TemaProvider, BotaoTema } from "./aparencia/TemaContext.jsx";
import { EspacoAcoesPagina } from "./components/comum/AcoesPagina.jsx";
import { ControleTamanhoTexto } from "./aparencia/ControleTamanhoTexto.jsx";
import { podeVerSalarios, rotuloPerfil } from "./autenticacao/perfis.js";
import { empresa } from "./config/empresa.js";

// As telas internas são baixadas só quando abertas: quem abre o login não carrega os
// gráficos, os relatórios e os cadastros de uma vez.
const pagina = (carregar, nome) =>
  lazy(() => carregar().then((modulo) => ({ default: modulo[nome] })));
const DashboardGeralPage = pagina(
  () => import("./pages/DashboardGeralPage.jsx"),
  "DashboardGeralPage",
);
const DashboardEntidadePage = pagina(
  () => import("./pages/DashboardEntidadePage.jsx"),
  "DashboardEntidadePage",
);
const PremiacaoPage = pagina(() => import("./pages/PremiacaoPage.jsx"), "PremiacaoPage");
const TarefasPage = pagina(() => import("./pages/TarefasPage.jsx"), "TarefasPage");
const ImportacaoPage = pagina(() => import("./pages/ImportacaoPage.jsx"), "ImportacaoPage");
const RelatoriosPage = pagina(() => import("./pages/RelatoriosPage.jsx"), "RelatoriosPage");
const RelatoriosHistoricoPage = pagina(
  () => import("./pages/RelatoriosHistoricoPage.jsx"),
  "RelatoriosHistoricoPage",
);
const CadastroPage = pagina(() => import("./pages/CadastroPage.jsx"), "CadastroPage");
const UsuariosPage = pagina(() => import("./pages/UsuariosPage.jsx"), "UsuariosPage");
const ListasCadastroPage = pagina(
  () => import("./pages/ListasCadastroPage.jsx"),
  "ListasCadastroPage",
);
const AprovacaoHorasPage = pagina(
  () => import("./pages/AprovacaoHorasPage.jsx"),
  "AprovacaoHorasPage",
);
const FechamentoMesPage = pagina(
  () => import("./pages/FechamentoMesPage.jsx"),
  "FechamentoMesPage",
);
const MinhasHorasPage = pagina(() => import("./pages/MinhasHorasPage.jsx"), "MinhasHorasPage");

// Link do menu para um cadastro definido em config/cadastros.jsx.
const resourceLink = (key) => {
  const resource = resources.find((item) => item.key === key);
  return { to: `/${key}`, label: resource.title, icon: resource.icon };
};

const MINHAS_HORAS = { to: "/minhas-horas", label: "Minhas horas", icon: Clock3 };

/** Menu lateral em três grupos, na ordem descrita no documento (história 2.4). */
const NAV_GROUPS = [
  {
    title: "Análise",
    links: [
      { to: "/dashboard", label: "Dashboard Geral", icon: LayoutDashboard, end: true },
      { to: "/dashboard/projetos", label: "Visão por projeto", icon: ChartNoAxesCombined },
      { to: "/dashboard/colaboradores", label: "Visão por colaborador", icon: UserRoundSearch },
      { to: "/relatorios", label: "Relatórios", icon: FileChartColumn },
    ],
  },
  {
    title: "Cadastros",
    links: ["clientes", "colaboradores", "remuneracoes", "projetos"].map(resourceLink),
  },
  {
    title: "Operação",
    links: [
      resourceLink("apontamentos"),
      { to: "/aprovacao-horas", label: "Aprovação de horas", icon: CheckCheck },
      { to: "/fechamento-mes", label: "Fechamento do mês", icon: CalendarCheck },
      { to: "/tarefas", label: "Tarefas e sprints", icon: ListTodo },
      { to: "/premiacao", label: "Premiação", icon: Award },
      { to: "/importacao", label: "Importar horas", icon: FileUp },
    ],
  },
];

// Menu conforme o perfil: o Colaborador vê só Minhas horas; quem tem colaborador
// vinculado também lança as próprias horas; Usuários só para o Administrador. A API confere o
// perfil de novo em cada rota.
function gruposDoMenu(user) {
  if (user.perfil === "COLABORADOR") return [{ title: "Operação", links: [MINHAS_HORAS] }];
  const grupos = NAV_GROUPS.map((grupo) => {
    let links = grupo.links;
    // Gestor não vê a tabela de remuneração.
    if (!podeVerSalarios(user)) links = links.filter((link) => link.to !== "/remuneracoes");
    if (grupo.title === "Operação" && user.colaboradorId) links = [MINHAS_HORAS, ...links];
    return { ...grupo, links };
  });
  if (user.perfil === "ADMINISTRADOR")
    grupos.push({
      title: "Administração",
      links: [
        { to: "/usuarios", label: "Usuários", icon: UserCog },
        { to: "/listas-cadastro", label: "Listas de cadastro", icon: ListChecks },
      ],
    });
  return grupos;
}

// Rotas fora do perfil voltam para a tela inicial dele.
function SomentePerfis({ perfis, children }) {
  const { user } = useAutenticacao();
  if (perfis.includes(user?.perfil)) return children;
  return <Navigate to={user?.perfil === "COLABORADOR" ? "/minhas-horas" : "/dashboard"} replace />;
}

// Raiz da aplicação: tema e sessão disponíveis para todas as telas.
export function App() {
  return (
    <TemaProvider>
      <AutenticacaoProvider>
        <AppRoutes />
      </AutenticacaoProvider>
    </TemaProvider>
  );
}

// Mapa de endereços para telas. Enquanto a sessão é conferida mostra "Verificando sessão…".
function AppRoutes() {
  const auth = useAutenticacao();
  if (auth.loading)
    return (
      <main className="login-page" role="status">
        Verificando sessão…
      </main>
    );
  if (auth.error)
    return (
      <main className="login-page">
        <div className="login-card">
          <p role="alert">{auth.error}</p>
          <button className="primary-button" onClick={() => auth.restore()}>
            Tentar novamente
          </button>
          <button className="secondary-button" onClick={auth.logout}>
            Voltar ao login
          </button>
        </div>
      </main>
    );
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/esqueci-senha" element={<EsqueciSenhaPage />} />
      <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
      {/* Rotas internas: só abrem com login (ver ProtectedLayout). */}
      <Route element={<ProtectedLayout />}>
        <Route
          path="/"
          element={
            <Navigate
              to={auth.user?.perfil === "COLABORADOR" ? "/minhas-horas" : "/dashboard"}
              replace
            />
          }
        />
        <Route path="/minhas-horas" element={<MinhasHorasPage />} />
        <Route
          path="/usuarios"
          element={
            <SomentePerfis perfis={["ADMINISTRADOR"]}>
              <UsuariosPage />
            </SomentePerfis>
          }
        />
        <Route
          path="/listas-cadastro"
          element={
            <SomentePerfis perfis={["ADMINISTRADOR"]}>
              <ListasCadastroPage />
            </SomentePerfis>
          }
        />
        {/* Telas de gestão: Administrador e Gestor. */}
        <Route
          element={
            <SomentePerfis perfis={["ADMINISTRADOR", "GESTOR", "FINANCEIRO"]}>
              <Outlet />
            </SomentePerfis>
          }
        >
          <Route path="/dashboard" element={<DashboardGeralPage />} />
          <Route path="/aprovacao-horas" element={<AprovacaoHorasPage />} />
          <Route path="/fechamento-mes" element={<FechamentoMesPage />} />
          {/* Sem o código na URL, o dashboard individual abre na escolha do projeto/colaborador. */}
          <Route path="/dashboard/projetos" element={<DashboardEntidadePage type="projetos" />} />
          <Route
            path="/dashboard/projetos/:id"
            element={<DashboardEntidadePage type="projetos" />}
          />
          <Route
            path="/dashboard/colaboradores"
            element={<DashboardEntidadePage type="colaboradores" />}
          />
          <Route
            path="/dashboard/colaboradores/:id"
            element={<DashboardEntidadePage type="colaboradores" />}
          />
          <Route path="/premiacao" element={<PremiacaoPage />} />
          <Route path="/tarefas" element={<TarefasPage />} />
          <Route path="/importacao" element={<ImportacaoPage />} />
          <Route path="/relatorios" element={<RelatoriosPage />} />
          <Route path="/relatorios/historico" element={<RelatoriosHistoricoPage />} />
          <Route path="/relatorios/:id" element={<RelatoriosPage />} />
          {resources.map((resource) => (
            <Route
              key={resource.key}
              path={`/${resource.key}`}
              element={
                resource.key === "remuneracoes" ? (
                  <SomentePerfis perfis={["ADMINISTRADOR", "FINANCEIRO"]}>
                    <CadastroPage key={resource.key} config={resource} />
                  </SomentePerfis>
                ) : (
                  <CadastroPage key={resource.key} config={resource} />
                )
              }
            />
          ))}
        </Route>
        <Route
          path="*"
          element={
            <Navigate
              to={auth.user?.perfil === "COLABORADOR" ? "/minhas-horas" : "/dashboard"}
              replace
            />
          }
        />
      </Route>
    </Routes>
  );
}

// Layout das telas internas. Sem usuário logado, redireciona para /login
// guardando o endereço pedido.
function ProtectedLayout() {
  const auth = useAutenticacao();
  const location = useLocation();
  const [actionsSlot, setActionsSlot] = useState(null);
  // Menu recolhido ou não; a escolha fica salva no navegador.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem("code-bi-sidebar-collapsed");
      if (saved !== null) return saved === "true";
    } catch {
      // Mantém o controle disponível mesmo sem armazenamento local.
    }
    return window.matchMedia("(max-width: 860px)").matches;
  });
  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("code-bi-sidebar-collapsed", String(next));
    } catch {
      /* Preferência apenas nesta sessão. */
    }
  }
  if (!auth.user)
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search + location.hash }}
      />
    );
  const sidebarToggle = (
    <button
      className="icon-button sidebar-toggle"
      type="button"
      onClick={toggleSidebar}
      aria-expanded={!collapsed}
      aria-controls="sidebar-navigation"
      aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
      title={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
    >
      {collapsed ? (
        <PanelLeftOpen size={18} aria-hidden="true" />
      ) : (
        <PanelLeftClose size={18} aria-hidden="true" />
      )}
    </button>
  );
  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand-row">
            <div className="brand">
              <DatabaseZap size={22} aria-hidden="true" />
              <div className="brand-copy">
                <strong>{empresa.nomeSistema}</strong>
                <span>Gestão de projetos</span>
              </div>
            </div>
            {sidebarToggle}
          </div>
        </div>

        <nav className="nav-list" id="sidebar-navigation" aria-label="Menu principal">
          {gruposDoMenu(auth.user).map((group) => (
            <div className="nav-group" key={group.title} role="group" aria-label={group.title}>
              <span className="nav-group-title" aria-hidden="true">
                {group.title}
              </span>
              {group.links.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className="nav-link"
                  title={collapsed ? label : undefined}
                  aria-label={label}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span className="sidebar-label">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="session-panel">
          <span className="session-name" title={auth.user.nomeUsuario}>
            {auth.user.nomeUsuario.charAt(0).toLocaleUpperCase("pt-BR") +
              auth.user.nomeUsuario.slice(1)}
            {auth.user.perfil && (
              <small className="session-role">{rotuloPerfil(auth.user.perfil)}</small>
            )}
          </span>
          <button
            className="secondary-button logout-button"
            type="button"
            onClick={auth.logout}
            title={collapsed ? "Sair" : undefined}
            aria-label="Sair"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="sidebar-label">Sair</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        {/* Barra superior: ações da página (Atualizar), tamanho do texto (Aa) e tema. */}
        <header className="topbar">
          <div className="page-actions" ref={setActionsSlot} />
          <div className="topbar-controls" role="group" aria-label="Preferências de exibição">
            <ControleTamanhoTexto />
            <BotaoTema />
          </div>
        </header>
        <div className="main-content">
          <EspacoAcoesPagina.Provider value={actionsSlot}>
            {/* O menu e a barra continuam na tela enquanto a próxima tela é baixada. */}
            <Suspense
              fallback={
                <p className="page-loading" role="status">
                  Carregando…
                </p>
              }
            >
              <Outlet />
            </Suspense>
          </EspacoAcoesPagina.Provider>
        </div>
      </main>
    </div>
  );
}
