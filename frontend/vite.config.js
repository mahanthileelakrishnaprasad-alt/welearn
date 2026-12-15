import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  server: { proxy: { "/api": "http://localhost:8000" } },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: { output: { manualChunks: {
      react: ["react", "react-dom", "react-router-dom"],
      flow: ["reactflow"],
      dnd: ["@dnd-kit/core", "@dnd-kit/sortable", "@dnd-kit/utilities"],
    } } },
  },
});
