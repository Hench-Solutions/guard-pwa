import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Vimpact Gate',
        short_name: 'Gate',
        description: 'Gate pass capture for Vimpact Care',
        theme_color: '#E8763A',
        background_color: '#F4EFE4',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // App shell + static assets only. Gate pass photos/records are
        // handled by our own IndexedDB queue in src/lib/db.js, not by
        // Workbox — they need app-level retry/status, not just caching.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      },
    }),
  ],
})
