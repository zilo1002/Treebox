<!-- App.vue -->
<template>
  <EnvelopeScreen v-if="!store.opened" @open="onOpen" />
  <div v-else class="app-shell" ref="appShell" @touchstart="onTouchStart" @touchmove="onTouchMove" @touchend="onTouchEnd">
    <!-- 下拉刷新指示器 -->
    <div class="pull-refresh" :class="{ 'pull-refresh--active': pullState === 'pulling' || pullState === 'loading', 'pull-refresh--release': pullState === 'release' }" :style="{ transform: `translateY(${pullOffset}px)` }">
      <div class="pull-refresh__spinner">
        <svg v-if="pullState !== 'loading'" class="pull-refresh__arrow" :style="{ transform: `rotate(${pullOffset > 60 ? 180 : 0}deg)` }" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <polyline points="19 12 12 19 5 12"/>
        </svg>
        <svg v-else class="pull-refresh__loading" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
        </svg>
      </div>
      <span class="pull-refresh__text">
        {{ pullState === 'release' ? '释放立即刷新' : pullState === 'loading' ? '刷新中...' : '下拉刷新' }}
      </span>
    </div>

    <!-- 背景动画层 -->
    <div v-if="store.bgAnimation" class="bg-animation-layer">
      <img :src="store.bgAnimation" class="bg-animation-img" alt="" />
      <div class="bg-animation-overlay"></div>
    </div>


    <AppHeader />
    <SearchBar v-if="showSearch" />
    <main class="app-content" :style="{ transform: `translateY(${pullOffset}px)` }">
      <RouterView />
    </main>
    <BottomNav />
  </div>
  <SettingsModal />
</template>

<script setup>
import { ref, provide, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from './stores/app'
import { useTheme } from './composables/useTheme'
import EnvelopeScreen from './components/EnvelopeScreen.vue'
import AppHeader from './components/AppHeader.vue'
import BottomNav from './components/BottomNav.vue'
import SearchBar from './components/SearchBar.vue'
import SettingsModal from './components/SettingsModal.vue'

const store = useAppStore()
const router = useRouter()
useTheme()

// 外观云同步：改了主题色等就存账号；登录时把云端外观恢复回来（清浏览器也不丢）
const APPEARANCE_FIELDS = ['theme', 'accent', 'bgColor', 'textColor', 'navColor', 'cardColor', 'splashBgColor', 'splashEnvelopeColor', 'radius', 'fontSize', 'enableGlass', 'reduceMotion', 'grid', 'navGrid']
let applyingCloud = false
let saveTimer = null
watch(APPEARANCE_FIELDS.map(f => () => store[f]), () => {
  if (applyingCloud) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(async () => {
    const appearance = {}
    APPEARANCE_FIELDS.forEach(f => { appearance[f] = store[f] })
    try {
      const { saveAppearanceToCloud } = await import('./lib/auth.js')
      await saveAppearanceToCloud(appearance)
    } catch { /* 未登录/离线时只存本地 */ }
  }, 1200)
})
function onCloudAppearance(e) {
  const a = e.detail || {}
  applyingCloud = true
  APPEARANCE_FIELDS.forEach(f => { if (a[f] !== undefined) store[f] = a[f] })
  setTimeout(() => { applyingCloud = false }, 50)
}
onMounted(() => window.addEventListener('banyanbaum:appearance', onCloudAppearance))
onUnmounted(() => window.removeEventListener('banyanbaum:appearance', onCloudAppearance))

const showSearch = ref(false)
provide('showSearch', showSearch)

function onOpen() {
  try { sessionStorage.setItem('toolbox_session_opened', '1') } catch { /* 存储被禁时只影响下次是否显示信封 */ }
  store.opened = true
  router.replace('/')
}

// === 下拉刷新逻辑 ===
const pullState = ref('idle') // idle | pulling | release | loading
const pullOffset = ref(0)
const touchStartY = ref(0)
const appShell = ref(null)

function onTouchStart(e) {
  if (pullState.value === 'loading') return
  // 输入框、按钮等交互元素上的触摸不参与下拉刷新：否则在「我的」页点输入框时页面会被拉动、松手还可能整页刷新，看起来像不能输、总跳转。
  if (e.target?.closest?.('input, textarea, select, button, a, [contenteditable="true"], .account-panel')) return
  // 只有在页面顶部才触发下拉刷新
  const scrollTop = appShell.value?.querySelector('.app-content')?.scrollTop || 0
  if (scrollTop > 0) return
  touchStartY.value = e.touches[0].clientY
  pullState.value = 'pulling'
}

function onTouchMove(e) {
  if (pullState.value === 'idle' || pullState.value === 'loading') return
  const scrollTop = appShell.value?.querySelector('.app-content')?.scrollTop || 0
  if (scrollTop > 0) {
    pullState.value = 'idle'
    pullOffset.value = 0
    return
  }
  const delta = e.touches[0].clientY - touchStartY.value
  if (delta > 0) {
    // 阻尼效果，越拉越难拉
    pullOffset.value = Math.min(delta * 0.5, 100)
    pullState.value = pullOffset.value >= 60 ? 'release' : 'pulling'
  }
}

function onTouchEnd() {
  if (pullState.value === 'release') {
    pullState.value = 'loading'
    pullOffset.value = 60
    // 触发刷新，保持当前路由
    setTimeout(() => {
      location.reload()
    }, 600)
  } else {
    pullState.value = 'idle'
    pullOffset.value = 0
  }
}
</script>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  /* 温室光感：左上一点叶绿、右下一点暖赭，其余仍是用户选的底色 */
  background:
    radial-gradient(560px 380px at 12% -6%, color-mix(in srgb, var(--accent) 13%, transparent), transparent 68%),
    radial-gradient(520px 420px at 105% 108%, color-mix(in srgb, #C98A4B 11%, transparent), transparent 70%),
    linear-gradient(168deg, var(--bg) 0%, color-mix(in srgb, var(--bg) 82%, var(--bg-muted)) 100%);
}
.app-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 18px 16px 16px;
  /* 大屏（平板/折叠屏展开）限宽居中，手机上仍是整宽 */
  width: min(100%, 960px);
  margin-inline: auto;
  padding-bottom: calc(92px + env(safe-area-inset-bottom, 0px));
  position: relative;
  z-index: 1;
  transition: transform 0.15s ease;
}

/* 下拉刷新指示器 */
.pull-refresh {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 60px;
  padding-bottom: 8px;
  transform: translateY(-60px);
  transition: transform 0.15s ease;
  pointer-events: none;
  color: var(--text-secondary);
}
.pull-refresh--active {
  transition: none;
}
.pull-refresh__spinner {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}
.pull-refresh__arrow {
  transition: transform 0.2s ease;
}
.pull-refresh__loading {
  animation: pullSpin 0.8s linear infinite;
}
@keyframes pullSpin {
  to { transform: rotate(360deg); }
}
.pull-refresh__text {
  font-size: 12px;
  color: var(--text-tertiary);
}

/* 背景动画层 */
.bg-animation-layer {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.bg-animation-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: bgZoom 20s ease-in-out infinite alternate;
}
@keyframes bgZoom {
  0% { transform: scale(1); }
  100% { transform: scale(1.08); }
}
.bg-animation-overlay {
  position: absolute;
  inset: 0;
  background: var(--bg);
  opacity: 0.75;
  backdrop-filter: blur(2px);
}

</style>
