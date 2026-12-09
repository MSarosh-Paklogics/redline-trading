import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

// Test-only: the REAL app (src/main.tsx, real routes and shell) for synthetic auth testing, never part of the app build.
//   NODE_ENV=development vite build --config vite.synthetic-app.config.ts --mode synthetic
//   vite preview --config vite.synthetic-app.config.ts --mode synthetic
// Persistent development uses this same config with `--mode persistent-dev` (fixed origins https://app.redline.test:8443 and
// https://api.redline.test:8443) and no NODE_ENV override:
//   VITE_REDLINE_API_URL=https://api.redline.test:8443 vite build --config vite.synthetic-app.config.ts --mode persistent-dev
// Isolation: no Vite proxy (so /stream and /engine18/live cannot reach Frye/Render from the server side: the preview
// server has no outbound code), no dev client (no WebSocket), and a CSP allowing only this origin and the Redline API
// origin, so the browser refuses any other destination even if the app, a ?api= override or localStorage names one.
// Only the launcher's exact printed API origin may reach the CSP. Anything else is left out of it (the app's own origin check
// then refuses it at runtime, which origins.mjs relies on) and reported, never inserted.
const requested = process.env.VITE_REDLINE_API_URL ?? "";
const apiOrigin = /^https:\/\/api\.redline\.test:[1-9]\d{0,4}$/.test(requested) ? requested : "";
if (requested && !apiOrigin) console.warn("VITE_REDLINE_API_URL is not https://api.redline.test:<port>: not added to the CSP");

export default defineConfig({
  envDir: false,
  cacheDir: path.resolve(__dirname, "node_modules/.vite-synthetic-app"),
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "synthetic-csp",
      transformIndexHtml: (html) =>
        html.replace(
          "<head>",
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' ${apiOrigin}; base-uri 'none'; form-action 'none'" />`,
        ),
    },
  ],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: { outDir: path.resolve(__dirname, "node_modules/.synthetic-app-dist"), emptyOutDir: true },
  preview: { host: "127.0.0.1", port: 5173, strictPort: true },
});
