import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// Dev proxies mirror production (vercel.json): Backend 2 live candles are same-origin /stream/..., and
// pages not yet ported come from the vanilla Redline app (npm run dev in the repo root, port 4173).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    // the drawing tools are shared with the vanilla app (repo root chart-drawings.js)
    fs: { allow: [".."] },
    proxy: {
      "/stream": { target: "https://frye-market-backend-2.onrender.com", changeOrigin: true },
      "/engine18/live": { target: "https://frye-engine18-rithmic-test-probe.onrender.com", changeOrigin: true },
      "/legacy": { target: "http://127.0.0.1:4173", rewrite: (p) => p.replace(/^\/legacy/, "") || "/" },
    },
  },
});
