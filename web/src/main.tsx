import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/app/App";
import "@/styles/globals.css";
import "@/styles/phone.css";

// RouteError reloads once when a stale deploy's page file is gone; clear that guard after a healthy minute.
window.setTimeout(() => { try { sessionStorage.removeItem("redline-chunk-reload"); } catch { /* storage blocked */ } }, 60_000);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
