<!-- BottomNav.vue -->
<template>
  <nav class="bottom-nav safe-bottom">
    <RouterLink v-for="item in tabs" :key="item.to" :to="item.to" class="nav-item" :class="{ active: isActive(item.to) }">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" v-html="item.icon"></svg>
      <span>{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getAuthUser } from '../lib/auth.js'

const route = useRoute()
const { t } = useI18n()

const authUser = ref(getAuthUser())
const isLoggedIn = computed(() => !!authUser.value)
function onAuthChanged(event) {
  authUser.value = event?.detail?.user ?? getAuthUser()
}
onMounted(() => window.addEventListener('banyanbaum-auth-changed', onAuthChanged))
onUnmounted(() => window.removeEventListener('banyanbaum-auth-changed', onAuthChanged))

const tabs = computed(() => [
  { to: '/', label: t('nav.home'), icon: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" fill="currentColor"/>' },
  { to: '/all', label: t('nav.all'), icon: '<path d="M4 6h16M4 12h10M4 18h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' },
  { to: '/fav', label: t('nav.fav'), icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="currentColor"/>' },
  { to: '/account', label: isLoggedIn.value ? t('nav.me') : t('nav.account'), icon: '<circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 20c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' },
])

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>

<style scoped>
.bottom-nav {
  display: flex;
  justify-content: space-around;
  gap: 4px;
  width: min(calc(100% - 24px), 560px);
  margin: 0 auto calc(10px + env(safe-area-inset-bottom, 0px));
  padding: 6px;
  border: 1px solid color-mix(in srgb, var(--border) 80%, transparent);
  border-radius: 24px;
  background: var(--nav-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  box-shadow: 0 14px 34px -16px var(--shadow), 0 2px 8px -4px var(--shadow);
  position: sticky;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  z-index: 10;
  flex-shrink: 0;
}
.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 4px 6px;
  border-radius: 18px;
  text-decoration: none;
  color: var(--text-tertiary);
  font-size: 0.6875rem;
  font-weight: 500;
  transition: color 0.15s, background 0.15s, transform 0.12s;
}
.nav-item:active { transform: scale(0.94); }
.nav-item.active { color: var(--accent); background: var(--accent-soft, rgba(53,107,87,0.14)); font-weight: 700; }
.nav-item svg { transition: transform 0.15s; }
.nav-item:hover svg { transform: translateY(-1px) scale(1.06); }
</style>