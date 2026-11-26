/**
 * Ponto de entrada do front (React + Vite): lê o nome do sistema, o fuso e a moeda da
 * empresa na API e só então carrega e monta o App dentro do roteador. Rodar com `pnpm run dev` na
 * pasta frontend (http://localhost:5173).
 */

import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { carregarEmpresa, empresa } from "./config/empresa.js";
import "./styles.css";

const baseURL = import.meta.env?.VITE_API_URL || "http://localhost:3333/api";

carregarEmpresa(baseURL)
  .then(() => import("./App.jsx"))
  .then(({ App }) => {
    document.title = empresa.nomeSistema;
    createRoot(document.getElementById("root")).render(
      <StrictMode>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StrictMode>,
    );
  });
