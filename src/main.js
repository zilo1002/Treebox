import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import './assets/style.css'
import { initializeAuth } from './lib/auth.js'


const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(i18n)
// 先恢复 Supabase 登录态；失败不挡工具使用，账号页会显示具体错误。
initializeAuth().catch(() => {})
app.mount('#app')
