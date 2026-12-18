import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
  const isSingleFile = mode === "singlefile";
  return {
    base: "./",
    plugins: [
      react(),
      tailwindcss(),
      ...(isSingleFile ? [viteSingleFile()] : []),
    ],
    define: {
      __SINGLEFILE__: JSON.stringify(isSingleFile),
    },
    build: {
      target: "es2022",
      outDir: isSingleFile ? "dist-singlefile" : "dist",
      assetsInlineLimit: isSingleFile ? 100_000_000 : 4096,
      chunkSizeWarningLimit: 2500,
    },
    worker: {
      format: "es",
    },
  };
});
