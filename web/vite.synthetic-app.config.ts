import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

// Test-only: the REAL app (src/main.tsx, real routes and shell) for synthetic auth testing, never part of the app build.
//   NODE_ENV=development vite build --config vite.synthetic-app.config.ts --mode synthetic
//   vite preview --config vite.synthetic-app.config.ts --mode synthetic
// Isolation: no Vite proxy (so /stream and /engine18/live cannot reach Frye/Render from the server side: the preview
// server has no outbound code), no dev client (no WebSocket), and a CSP allowing only this origin and the Redline API
// origin, so the browser refuses any other destination even if the app, a ?api= override or localStorage names one.
// The CSP is built from this value, so it must be exactly the launcher's printed API origin (or empty when only building).
const apiOrigin = process.env.VITE_REDLINE_API_URL ?? "";
if (apiOrigin && !/^https:\/\/api\.redline\.test:[1-9]\d{0,4}$/.test(apiOrigin)) {
  throw new Error("VITE_REDLINE_API_URL must be https://api.redline.test:<port>");
}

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
