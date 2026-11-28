import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["vimpact-logo.png", "apple-touch-icon.png", "robots.txt"],
      manifest: {
        id: "/",
        name: "Vimpact Gate",
        short_name: "Vimpact Gate",
        description:
          "Gate pass capture for Vimpact Care — offline queue and camera",
        theme_color: "#24262B",
        background_color: "#F2F3F1",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/",
        scope: "/",
        lang: "en",
        categories: ["business", "productivity"],
        icons: [
          {
            src: "pwa-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "pwa-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // App shell + static assets only. Gate pass photos/records are
        // handled by our own IndexedDB queue in src/lib/db.js, not by
        // Workbox — they need app-level retry/status, not just caching.
        globPatterns: ["**/*.{js,css,html,svg,ico,webmanifest}"],
        // Large photo assets stay network-first; keep SW generation snappy.
        globIgnores: [
          "**/dashboard-*.png",
          "**/add-gate-pass-*.png",
          "**/factory-*.png",
          "**/search-gate-pass-*.png",
          "**/vimpact-logo-*.png",
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: "/index.html",
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
