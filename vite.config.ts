import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import {
  manifestCspPlugin,
  mkcertPlugin,
} from "@cognite/app-sdk/vite";
import { printFusionUrlPlugin } from "./vite-print-fusion-url";

export default defineConfig({
  base: "./",
  plugins: [
    manifestCspPlugin(),
    react(),
    mkcertPlugin(),
    printFusionUrlPlugin(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["pixi.js"],
  },
  server: {
    port: 3001,
  },
  worker: {
    format: "es",
  },
});
