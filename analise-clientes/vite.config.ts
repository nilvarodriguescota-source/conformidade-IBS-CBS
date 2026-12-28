import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  server: { port: 8080 },
  plugins: [react()],
  assetsInclude: ["**/*.xlsx"], // planilha-modelo
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Optional parts of jsPDF (HTML and SVG to PDF), not used here
      html2canvas: path.resolve(__dirname, "./src/lib/vazio.ts"),
      canvg: path.resolve(__dirname, "./src/lib/vazio.ts"),
      dompurify: path.resolve(__dirname, "./src/lib/vazio.ts"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
});
