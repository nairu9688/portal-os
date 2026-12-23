import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./telecommande.css";
import { demarrer } from "./connexion";
import { TelecommandeApp } from "./TelecommandeApp";

demarrer();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TelecommandeApp />
  </StrictMode>,
);
