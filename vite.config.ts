import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Fútbol', short_name: 'Fútbol', lang: 'es', display: 'standalone',
        start_url: './', background_color: '#eaf4fc', theme_color: '#1259b0',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [{
          // Red primero: sin conexión se muestra lo último que se vio.
          urlPattern: ({ url }) => ['site.api.espn.com', 'sports.core.api.espn.com'].includes(url.hostname),
          handler: 'NetworkFirst',
          options: { cacheName: 'espn', networkTimeoutSeconds: 8, expiration: { maxEntries: 300, maxAgeSeconds: 604800 } },
        }],
      },
    }),
  ],
});
