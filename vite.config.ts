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
        start_url: './', background_color: '#0c0d10', theme_color: '#0c0d10',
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
          urlPattern: ({ url }) => url.hostname === 'site.api.espn.com',
          handler: 'NetworkFirst',
          options: { cacheName: 'espn', networkTimeoutSeconds: 8, expiration: { maxEntries: 120, maxAgeSeconds: 604800 } },
        }],
      },
    }),
  ],
});
