import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";

// Persistent development (`vite --mode persistent-dev`, customer auth against a local backend): no Frye/Render proxy and a CSP
// that lets the browser reach only this origin, the HMR socket and the Redline API origin. The market panels then show
// unavailable instead of calling live services. Only the two agreed API origins may reach the CSP (anything else is left out
// and the app's own origin check refuses it). script-src needs 'unsafe-inline' for the React refresh preamble: dev server only.
const PERSISTENT_API = ["http://localhost:5000", "https://api.redline.test:8443"];

// Dev proxies mirror production (vercel.json): Backend 2 live candles are same-origin /stream/..., and
// pages not yet ported come from the vanilla Redline app (npm run dev in the repo root, port 4173).
export default defineConfig(({ mode }) => {
  const persistent = mode === "persistent-dev";
  // an explicit process environment value wins over .env.persistent-dev.local / .env files (Vite's own loader)
  const requested = process.env.VITE_REDLINE_API_URL ?? loadEnv(mode, __dirname, "VITE_").VITE_REDLINE_API_URL ?? "";
  const api = PERSISTENT_API.includes(requested) ? requested : "";
  if (persistent && !api) console.warn(`VITE_REDLINE_API_URL must be one of ${PERSISTENT_API.join(" or ")}: authentication will be unavailable`);
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(persistent ? [{
        name: "persistent-dev-csp",
        transformIndexHtml: (html: string) =>
          html.replace(
            "<head>",
            `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' ws://localhost:5173 ws://127.0.0.1:5173 ${api}; base-uri 'none'; form-action 'none'" />`,
          ),
      }] : []),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Long-cached vendor files: they change only when a dependency is upgraded, not on every deploy.
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            data: ["@tanstack/react-query", "axios", "zustand"],
          },
        },
      },
    },
    server: persistent
      ? { host: "127.0.0.1", port: 5173, strictPort: true, fs: { allow: [".."] } }
      : {
          port: 5173,
          // the drawing tools are shared with the vanilla app (repo root chart-drawings.js)
          fs: { allow: [".."] },
          proxy: {
            "/stream": { target: "https://frye-market-backend-2.onrender.com", changeOrigin: true },
            "/engine18/live": { target: "https://frye-engine18-rithmic-test-probe.onrender.com", changeOrigin: true },
          },
        },
  };
});
