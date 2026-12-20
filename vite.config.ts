import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  root: 'src/web',
  build: { outDir: '../../dist', emptyOutDir: true },
  server: { proxy: { '/api': 'http://localhost:8787' } },
  // ZBar 用 wasm 內嵌在 JS 的版本：離線也能用，不必另外快取 .wasm
  resolve: { conditions: ['zbar-inlined', ...defaultClientConditions] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '禮品卡',
        short_name: '禮品卡',
        lang: 'zh-Hant',
        start_url: '/',
        display: 'standalone',
        background_color: '#f6f7f9',
        theme_color: '#c2410c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // .mjs：ZBar 的模組，要一起快取才能離線掃描
      workbox: { navigateFallbackDenylist: [/^\/api\//], globPatterns: ['**/*.{js,mjs,css,html,png}'] },
    }),
  ],
});
