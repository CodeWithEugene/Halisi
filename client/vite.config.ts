import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served at /app (marketing at /, API at /api). In dev the marketing server proxies /app here and /api to the server.
export default defineConfig({
  base: "/app/",
  plugins: [react()],
  // APP_PORT / API_PORT let a second checkout run beside the first; defaults are the documented ports.
  server: { port: Number(process.env.APP_PORT ?? 5173), strictPort: true, host: "localhost", proxy: { "/api": `http://localhost:${process.env.API_PORT ?? 8787}` } },
});
