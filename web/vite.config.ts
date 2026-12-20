import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// L'interface est servie par la WebView depuis
// https://appassets.androidplatform.net/assets/web/ : chemins relatifs obligatoires.
// APERCU_VEILLE=1 : construction à part pour les aperçus, avec les photos de apercus/ (jamais dans l'APK).
const apercu = !!process.env.APERCU_VEILLE;

export default defineConfig({
  base: "./",
  publicDir: apercu ? "apercus" : false,
  plugins: [react()],
  server: { fs: { allow: [".."] } },
  build: {
    outDir: apercu ? "../.apercu-veille" : "../android/app/src/main/assets/web",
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
