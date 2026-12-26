import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: false,
    allowedHosts: [".e2b.app", ".arena.ai", "localhost", "127.0.0.1"],
  },
  preview: {
    host: "0.0.0.0",
    allowedHosts: [".e2b.app", ".arena.ai", "localhost", "127.0.0.1"],
  },
  build: {
    // Android WebView eski sürümlerde de çalışsın: ?. ve ?? aşağıya derlenir.
    target: "es2018",
    chunkSizeWarningLimit: 1800,
  },
});
