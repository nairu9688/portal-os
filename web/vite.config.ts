import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// L'interface est servie par la WebView depuis
// https://appassets.androidplatform.net/assets/web/ : chemins relatifs obligatoires.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { fs: { allow: [".."] } },
  build: {
    outDir: "../android/app/src/main/assets/web",
    emptyOutDir: true,
    // WebView du Portal possiblement ancienne : on reste prudent.
    target: ["chrome74", "es2019"],
    cssTarget: "chrome74",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
} as any);
