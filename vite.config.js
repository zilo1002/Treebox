import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// 网页版部署在 GitHub Pages 的 /Banyanbaum/ 子路径下，保持 PWA 安装与离线缓存；
// APK 版用 --mode apk 构建：资源改相对路径、打包进 App 本地文件，不注册 Service Worker。
export default defineConfig(({ mode }) => {
  const isApk = mode === 'apk'
  // APK 版本号从 1.0.0 起独立于网页版：构建时直接读 android/app/build.gradle 的 versionName，
  // 注入 __APK_VERSION__ 供设置页显示与检查更新比较，避免两处手写版本号对不上。
  let apkVersion = ''
  if (isApk) {
    try {
      const gradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8')
      apkVersion = gradle.match(/versionName\s+"([^"]+)"/)?.[1] || ''
    } catch { /* 读不到时设置页回退网页版本号 */ }
  }
  return {
    define: { __APK_VERSION__: JSON.stringify(apkVersion) },
    base: isApk ? './' : '/Banyanbaum/',
    plugins: [
      vue(),
      !isApk && VitePWA({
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
            { src: './icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: './icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true
        }
      })
    ].filter(Boolean)
  }
})
