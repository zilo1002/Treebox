import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// 网页版部署在 GitHub Pages 的 /Banyanbaum/ 子路径下，保持 PWA 安装与离线缓存。
export default defineConfig({
  base: '/Banyanbaum/',
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Banyanbaum',
        short_name: 'Banyanbaum',
        description: '一个像书架一样的个人工具箱',
        theme_color: '#356B57',
        background_color: '#EEF3EC',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: './icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true
      }
    })
  ]
})
