/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative Pfade: die App läuft dann in jedem Unterordner einer Webseite.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev') },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': neue Versionen laden nie von selbst neu, sonst könnte das mitten im Training passieren.
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Mein Training',
        short_name: 'Training',
        description: 'Training, Ernährung und Fortschritt – alles nur auf deinem Handy.',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f1115',
        theme_color: '#0f1115',
        start_url: './',
        scope: './',
        shortcuts: [
          { name: 'Gewicht eintragen', short_name: 'Gewicht', url: './#gewicht', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Essen eintragen', short_name: 'Essen', url: './#essen', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
