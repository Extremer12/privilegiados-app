import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initTWADetection } from "@/services/mercadoPagoService";

// Capture TWA referrer / ?twa=1 parameter before any router or OAuth redirect
initTWADetection();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
