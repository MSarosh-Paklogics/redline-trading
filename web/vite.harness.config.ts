import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

// Auth-only harness, never part of the app build. Build it, then preview it (see harness/e2e/README.md):
//   NODE_ENV=development vite build --config vite.harness.config.ts --mode synthetic
//   vite preview --config vite.harness.config.ts --mode synthetic
// The built bundle has no Vite dev client, so the page opens no WebSocket at all. NODE_ENV=development keeps the
// SYNTHETIC gate (import.meta.env.DEV) honest: a normal production build still compiles it to false.
// No proxies; the page's CSP allows only itself and the validated Redline API origin.
// The CSP is built from this value, so it must be exactly the launcher's printed API origin (or empty when only building).
const apiOrigin = process.env.VITE_REDLINE_API_URL ?? "";
if (apiOrigin && !/^https:\/\/api\.redline\.test:[1-9]\d{0,4}$/.test(apiOrigin)) {
  throw new Error("VITE_REDLINE_API_URL must be https://api.redline.test:<port>");
}

export default defineConfig({
  root: path.resolve(__dirname, "harness"),
  envDir: false,
  cacheDir: path.resolve(__dirname, "node_modules/.vite-harness"),
  plugins: [
    react(),
    tailwindcss(),
    { name: "harness-csp", transformIndexHtml: (html) => html.replace("%REDLINE_API%", apiOrigin) },
  ],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: { outDir: path.resolve(__dirname, "node_modules/.harness-dist"), emptyOutDir: true },
  preview: { host: "127.0.0.1", port: 5173, strictPort: true },
  server: { host: "127.0.0.1", port: 5173, strictPort: true, hmr: false, fs: { allow: [__dirname] } },
});
