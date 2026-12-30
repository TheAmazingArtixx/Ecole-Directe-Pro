import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/bricolage-grotesque";
import "./index.css";
import App from "./App";

const container = document.getElementById("root");
if (!container) throw new Error("Élément racine introuvable.");

createRoot(container).render(<App />);
