import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

// Auth-only harness, never part of the app build: `vite --config vite.harness.config.ts --mode synthetic`.
// No proxies, no HMR socket; the page's CSP allows only itself and the validated Redline API origin.
export default defineConfig({
  root: path.resolve(__dirname, "harness"),
  envDir: false,
  cacheDir: path.resolve(__dirname, "node_modules/.vite-harness"),
  plugins: [
    react(),
    tailwindcss(),
    { name: "harness-csp", transformIndexHtml: (html) => html.replace("%REDLINE_API%", process.env.VITE_REDLINE_API_URL ?? "") },
  ],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: { host: "127.0.0.1", port: 5173, strictPort: true, hmr: false, fs: { allow: [__dirname] } },
});
