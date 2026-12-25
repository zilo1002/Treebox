import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import './assets/style.css'
import { migrateStoredKeys } from './lib/nativeBridge'

// APK 覆盖升级首次启动：把旧 origin 里已有的本地数据迁进原生存储，之后即使 origin 变化也不丢
try { migrateStoredKeys() } catch { /* 迁移失败时仍可走 localStorage 回退读取 */ }

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(i18n)
app.mount('#app')
