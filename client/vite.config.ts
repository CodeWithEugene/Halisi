import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served at /app (marketing at /, API at /api). In dev the marketing server proxies /app here and /api to the server.
export default defineConfig({
  base: "/app/",
  plugins: [react()],
  server: { port: 5173, strictPort: true, host: "localhost", proxy: { "/api": "http://localhost:8787" } },
});
