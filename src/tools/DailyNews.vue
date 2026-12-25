<template>
  <div class="daily-news">
    <div class="dn-head">
      <div>
        <h2>🗞️ 每日资讯</h2>
        <p v-if="data" class="dn-meta">
          {{ data.date }} · 共 {{ data.totals.items }} 条 ·
          {{ data.totals.fullSubcategories }}/{{ data.totals.subcategories }} 个子分类满 3 条
          <span v-if="data.totals.shortSubcategories">
            · {{ data.totals.shortSubcategories }} 个来源不足已标注
          </span>
        </p>
        <p v-else class="dn-meta">时尚 / AI / 健康 / 综合，每天自动抓取更新</p>
      </div>
      <button class="dn-retry" @click="load" :disabled="loading">
        {{ loading ? '加载中…' : '刷新' }}
      </button>
    </div>

    <!-- 每日 / 本周整理 / 收藏 -->
    <div class="dn-modes">
      <button :class="{ active: mode === 'daily' }" @click="mode = 'daily'">每日资讯</button>
      <button :class="{ active: mode === 'weekly' }" @click="mode = 'weekly'">
        本周整理<span v-if="weekly" class="dn-tab-count">{{ weekly.totals.items }}</span>
      </button>
      <button :class="{ active: mode === 'favorites' }" @click="mode = 'favorites'">
        ★ 收藏<span class="dn-tab-count">{{ favorites.length }}</span>
      </button>
      <button :class="{ active: accountOpen }" @click="openAccountPanel">{{ isLoggedIn ? '已登录' : '登录注册' }}</button>
    </div>

    <p v-if="favError" class="dn-short-note">⚠️ {{ favError }}</p>

    <div v-if="loading && !data && mode !== 'favorites'" class="dn-state">正在加载今日资讯…</div>
    <div v-else-if="error && !data && mode !== 'favorites'" class="dn-state dn-error">
      <p>资讯数据没加载出来（{{ error }}）。</p>
      <p>可能是网络问题，或者今天的数据还没生成。</p>
      <button class="dn-retry" @click="load">再试一次</button>
    </div>

    <!-- 每日 / 本周 -->
    <template v-if="data && mode !== 'favorites'">
      <p v-if="mode === 'weekly' && weekly" class="dn-meta dn-weekly-meta">
        覆盖 {{ weekly.range.from }} ~ {{ weekly.range.to }}（归档 {{ weekly.range.days }} 天）
        <span v-if="weekly.range.accumulating">· 数据积累中，满 7 天后为完整一周</span>
        · 按新鲜度/有图/原文完整选条，每子分类最多 1 条
      </p>
      <div v-if="mode === 'weekly' && !weekly" class="dn-state">
        本周整理还没生成，明天爬虫跑完后自动出现。
      </div>

      <template v-else>
        <!-- 三大区 -->
        <div class="dn-tabs">
          <button v-for="sec in modeSections" :key="sec.id"
            :class="{ active: sec.id === sectionId }"
            @click="selectSection(sec.id)">
            {{ sec.name }}<span class="dn-tab-count">{{ sectionCount(sec) }}</span>
          </button>
        </div>

        <!-- 大类筛选 -->
        <div class="dn-chips">
          <button :class="{ active: catName === '全部' }" @click="selectCat('全部')">全部</button>
          <button v-for="cat in section.categories" :key="cat.name"
            :class="{ active: catName === cat.name }"
            @click="selectCat(cat.name)">{{ cat.name }}</button>
        </div>

        <!-- 子分类筛选：全部呈现，不轮换（仅每日） -->
        <div v-if="mode === 'daily'" class="dn-chips dn-chips-sub">
          <button :class="{ active: subName === '全部' }" @click="subName = '全部'">全部子分类</button>
          <button v-for="sub in visibleSubs" :key="sub.cat + '/' + sub.name"
            :class="{ active: subName === sub.name && catName === sub.cat, short: sub.short }"
            @click="selectSub(sub)">
            {{ sub.name }} {{ sub.count }}/{{ sub.target }}{{ sub.short ? ' ·不足' : '' }}
          </button>
        </div>

        <p v-if="mode === 'daily' && selectedShortNote" class="dn-short-note">
          ⚠️ {{ selectedShortNote }}，没拿编的内容凑数。
        </p>
        <div v-if="!items.length" class="dn-state">这个分类没有条目。</div>
        <div class="dn-grid">
          <NewsCard v-for="it in items" :key="mode + it.id" :it="it" />
        </div>
      </template>
    </template>

    <!-- 收藏 -->
    <template v-if="mode === 'favorites'">
      <!-- 账号：登录/注册入口在收藏旁（收藏页顶部），与收藏同步逻辑共用 -->
      <div class="dn-account">
        <button class="dn-account-head" @click="accountOpen = !accountOpen">
          <span v-if="isLoggedIn">已登录（{{ authUser.email }}）· 收藏同步到云端，本机保留兜底 {{ accountOpen ? '▴' : '▾' }}</span>
          <span v-else>登录 / 注册 · 同步收藏到云端，换设备能拉回来 {{ accountOpen ? '▴' : '▾' }}</span>
        </button>
        <div v-if="accountOpen" class="dn-account-body">
          <template v-if="isLoggedIn">
            <p class="dn-account-hint">{{ $t('settings.accountLoggedInHint') }}</p>
            <p v-if="accountMsg" class="dn-account-hint">{{ accountMsg }}</p>
            <p v-if="accountError" class="dn-account-error">{{ accountError }}</p>
            <div class="dn-account-actions">
              <button class="dn-retry" :disabled="accountBusy" @click="manualSync">{{ $t('settings.syncFavorites') }}</button>
              <button class="dn-retry" :disabled="accountBusy" @click="doLogout">{{ $t('settings.logout') }}</button>
            </div>
          </template>
          <template v-else>
            <p class="dn-account-hint">{{ $t('settings.accountHint') }}</p>
            <input v-model.trim="accountEmail" type="email" class="dn-account-input" :placeholder="$t('settings.emailPlaceholder')" autocomplete="username" />
            <input v-model="accountPassword" type="password" class="dn-account-input" :placeholder="$t('settings.passwordPlaceholder')" autocomplete="current-password" @keyup.enter="doLogin" />
            <p v-if="accountError" class="dn-account-error">{{ accountError }}</p>
            <div class="dn-account-actions">
              <button class="dn-retry" :disabled="accountBusy" @click="doLogin">{{ $t('settings.login') }}</button>
              <button class="dn-retry" :disabled="accountBusy" @click="doRegister">{{ $t('settings.register') }}</button>
            </div>
          </template>
        </div>
      </div>
      <p class="dn-meta dn-weekly-meta">
        收藏整卡保存在本机浏览器，每日/每周刷新不会删；清浏览器数据会删本机这份。
        <template v-if="isLoggedIn">已登录（{{ authUser.email }}）：收藏还会同步到云端，本机仍保留一份兜底。</template>
        <template v-else>登录后收藏可同步到云端，换设备也能拉回来；不登录也能正常看资讯。</template>
      </p>
      <div class="dn-chips">
        <button :class="{ active: favFilter === 'all' }" @click="favFilter = 'all'">
          全部 {{ favorites.length }}
        </button>
        <button v-for="name in favCustomCats" :key="'c' + name"
          :class="{ active: favFilter === 'custom:' + name }"
          @click="favFilter = 'custom:' + name">
          📁 {{ name }} {{ favCount('custom:' + name) }}
        </button>
        <button v-for="name in favOrigCats" :key="'o' + name"
          :class="{ active: favFilter === 'orig:' + name }"
          @click="favFilter = 'orig:' + name">
          {{ name }} {{ favCount('orig:' + name) }}
        </button>
      </div>
      <div class="dn-fav-newcat">
        <input v-model.trim="newCatName" placeholder="新建收藏分类，如：想细看"
          maxlength="20" @keyup.enter="addCustomCat" />
        <button class="dn-retry" @click="addCustomCat">新建分类</button>
      </div>
      <div v-if="!favItems.length" class="dn-state">
        还没有收藏。看到想留的卡片，点卡片右上角的 ☆ 就能收藏，刷新也不会没。
      </div>
      <div class="dn-grid">
        <NewsCard v-for="it in favItems" :key="'fav' + it.id" :it="it" />
      </div>
    </template>

    <p v-if="data && mode !== 'favorites'" class="dn-generated">
      数据生成于 {{ data.generatedAt }}（{{ data.timezone }}），爬虫自动抓取，来源与日期见每张卡。
    </p>

    <!-- 图片放大：Teleport 到 body，避免祖先 transform 让 fixed 遮罩定位跑偏 -->
    <Teleport to="body">
    <div v-if="lightbox" class="dn-lightbox" @click="closeLightbox">
      <button class="dn-lightbox-close" @click.stop="closeLightbox">✕</button>
      <img v-if="!lightboxErr" :src="imgSrc(lightbox.imageUrl)" :alt="lightbox.title"
        referrerpolicy="no-referrer" @click.stop
        @error="lightboxErr = true" @load="lightboxErr = false" />
      <div v-else class="dn-lightbox-fallback" @click.stop>
        <p>原图加载失败，来源可能已防盗链或图片已下线。</p>
        <a v-if="lightbox.sourceUrl" :href="lightbox.sourceUrl" target="_blank" rel="noopener noreferrer">打开原文页看图</a>
      </div>
      <p class="dn-lightbox-cap">{{ lightbox.title }} · {{ lightbox.sourceName }}</p>
    </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, defineComponent, h, onMounted, onUnmounted, ref } from 'vue'
import { storageGet, storageSet } from '../lib/storage.js'
import { getAuthToken, getAuthUser, registerAccount, loginAccount, logoutAccount } from '../lib/auth.js'
import { scheduleFavoritesPush, syncFavoritesMerge } from '../lib/favoritesSync.js'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const props = defineProps({ tool: { type: Object, default: null } })

const data = ref(null)
const weekly = ref(null)
const loading = ref(false)
const error = ref('')
const mode = ref('daily')
const sectionId = ref(props.tool?.view || 'fashion')
const catName = ref('全部')
const subName = ref('全部')
const flipped = ref(new Set())
const imgErr = ref(new Set())
const lightbox = ref(null)
const lightboxErr = ref(false)
function openLightbox(it) { lightboxErr.value = false; lightbox.value = it }
function closeLightbox() { lightbox.value = null; lightboxErr.value = false }
function imgSrc(url) { return (url || '').replace(/^http:\/\//i, 'https://') }
const favError = ref('')
const authUser = ref(getAuthUser())
const isLoggedIn = computed(() => !!authUser.value)
function onAuthChanged() {
  authUser.value = getAuthUser()
  if (getAuthToken()) {
    // 登录成功后把本机和云端合并（收藏区账号面板登录时也做一遍；这里兜住登录态变化）
    syncFavoritesMerge().then(() => loadFavorites()).catch(() => {})
  }
}
function onFavoritesChanged() {
  loadFavorites()
}

/* ---------- 账号：收藏旁登录/注册入口（逻辑与原设置入口相同） ---------- */
const accountOpen = ref(false)
const accountEmail = ref('')
const accountPassword = ref('')
const accountBusy = ref(false)
const accountMsg = ref('')
const accountError = ref('')
function openAccountPanel() {
  mode.value = 'favorites'
  accountOpen.value = true
}
async function submitAuth(kind) {
  accountMsg.value = ''
  accountError.value = ''
  if (!accountEmail.value || !accountPassword.value) {
    accountError.value = t('settings.emailPasswordRequired')
    return
  }
  if (accountPassword.value.length < 8) {
    accountError.value = t('settings.passwordTooShort')
    return
  }
  accountBusy.value = true
  try {
    if (kind === 'register') await registerAccount(accountEmail.value, accountPassword.value)
    else await loginAccount(accountEmail.value, accountPassword.value)
    authUser.value = getAuthUser()
    accountPassword.value = ''
    // 登录后把本机已有收藏和云端合并，写回两边；失败只提示本机仍保留，不清登录态
    try {
      await syncFavoritesMerge()
      accountMsg.value = t(kind === 'register' ? 'settings.registerSuccess' : 'settings.loginSuccess')
    } catch {
      accountMsg.value = t(kind === 'register' ? 'settings.registerSuccess' : 'settings.loginSuccess')
    }
  } catch (e) {
    accountError.value = e?.message || t('settings.login')
  } finally {
    accountBusy.value = false
  }
}
function doLogin() { submitAuth('login') }
function doRegister() { submitAuth('register') }
async function doLogout() {
  accountBusy.value = true
  accountMsg.value = ''
  accountError.value = ''
  try {
    await logoutAccount()
    authUser.value = getAuthUser()
    accountEmail.value = ''
    accountPassword.value = ''
  } finally {
    accountBusy.value = false
  }
}
async function manualSync() {
  accountBusy.value = true
  accountMsg.value = ''
  accountError.value = ''
  try {
    await syncFavoritesMerge()
    accountMsg.value = t('settings.syncSuccess')
  } catch (e) {
    accountError.value = e?.message || t('settings.syncFavorites')
  } finally {
    accountBusy.value = false
  }
}

/* ---------- 收藏：localStorage 整卡快照，刷新/部署不删 ---------- */
const FAV_KEY = 'treebox-daily-favorites-v1'
const favorites = ref([])
const favCustomCats = ref([])
const favFilter = ref('all')
const newCatName = ref('')

function loadFavorites() {
  try {
    const raw = storageGet(FAV_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    favorites.value = Array.isArray(parsed.items) ? parsed.items : []
    favCustomCats.value = Array.isArray(parsed.categories) ? parsed.categories : []
  } catch { /* 本地数据损坏时从空开始，不影响浏览 */ }
}
function saveFavorites() {
  favError.value = ''
  const payload = () => JSON.stringify({
    items: favorites.value, categories: favCustomCats.value,
  })
  try {
    storageSet(FAV_KEY, payload())
  } catch {
    // 容量不够：把收藏原文截短再存，不静默丢失
    favorites.value = favorites.value.map(f => ({
      ...f, original: (f.original || '').slice(0, 1500),
    }))
    try {
      storageSet(FAV_KEY, payload())
      favError.value = '浏览器存储空间紧张，已把收藏原文截短保存。'
    } catch {
      favError.value = '收藏没存上：浏览器存储已满，删几条旧收藏再试。'
    }
  }
  // 已登录时把当前整份收藏防抖推到云端；未登录或推送失败都只存本机，不打扰浏览
  scheduleFavoritesPush(favorites.value, favCustomCats.value)
}
const favIds = computed(() => new Set(favorites.value.map(f => f.id)))
function toggleFav(it) {
  if (favIds.value.has(it.id)) {
    favorites.value = favorites.value.filter(f => f.id !== it.id)
  } else {
    favorites.value = [{
      id: it.id, title: it.title, summary: it.summary,
      original: it.original || '', excerptOnly: !!it.excerptOnly,
      truncated: !!it.truncated,
      archiveOnly: !!it.archiveOnly,
      sourceName: it.sourceName, sourceUrl: it.sourceUrl,
      imageUrl: it.imageUrl || '', palette: paletteOf(it),
      publishedAt: it.publishedAt, ageDays: it.ageDays ?? null, stale: !!it.stale,
      dateKnown: it.dateKnown, secName: it.secName, cat: it.cat,
      sub: it.sub, favCategory: '', savedAt: new Date().toISOString(),
    }, ...favorites.value]
  }
  saveFavorites()
}
function addCustomCat() {
  const name = newCatName.value
  if (!name) return
  if (!favCustomCats.value.includes(name)) {
    favCustomCats.value = [...favCustomCats.value, name]
    saveFavorites()
  }
  newCatName.value = ''
  favFilter.value = 'custom:' + name
}
function moveFav(it, cat) {
  favorites.value = favorites.value.map(f =>
    f.id === it.id ? { ...f, favCategory: cat } : f)
  saveFavorites()
}
const favOrigCats = computed(() =>
  [...new Set(favorites.value.map(f => `${f.secName}·${f.cat}`))])
function favCount(filter) {
  return favorites.value.filter(f => matchFav(f, filter)).length
}
function matchFav(f, filter) {
  if (filter === 'all') return true
  if (filter.startsWith('custom:')) return f.favCategory === filter.slice(7)
  if (filter.startsWith('orig:')) return `${f.secName}·${f.cat}` === filter.slice(5)
  return true
}
const favItems = computed(() =>
  favorites.value.filter(f => matchFav(f, favFilter.value)))

/* ---------- 数据加载 ---------- */
// 每日资讯数据源：后端（Turso 只读接口）优先，静态 daily.json 兜底。
// 收藏主存本机，登录后额外同步到云端；已读状态、自定义分类仍只存本机。
const DAILY_API_BASE = (import.meta.env.VITE_DAILY_API_BASE || 'https://banyanbaum-backend.vercel.app').replace(/\/+$/, '')
function isValidDaily(d) {
  return !!d && /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') && Array.isArray(d.sections) && d.sections.length > 0 && Number(d.totals?.items) > 0
}
async function fetchDailyJson(url, ms) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const base = import.meta.env.BASE_URL
    const staticUrl = `${base}data/daily.json?t=${Date.now()}`
    let payload = null
    try {
      const d = await fetchDailyJson(`${DAILY_API_BASE}/api/daily?t=${Date.now()}`, 12000)
      if (isValidDaily(d)) payload = d
    } catch { /* 后端不可达或返回不对时走静态文件兜底 */ }
    if (payload) {
      // 后端靠每天定时同步入库；万一整天漏跑，静态文件会比后端新。
      // 探一下静态文件开头（Range 只取头部，日期就在最前面）的日期，新了就改用静态文件。
      try {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 8000)
        try {
          const res = await fetch(staticUrl, { cache: 'no-store', signal: ctrl.signal, headers: { Range: 'bytes=0-255' } })
          if (res.ok) {
            const text = await res.text()
            const m = text.match(/"date"\s*:\s*"(\d{4}-\d{2}-\d{2})"/)
            if (m && m[1] > payload.date) {
              let st = null
              try { st = JSON.parse(text) } catch { /* 服务器忽略 Range 返回整文件时上面能直接解析；只回头部片段时走这里重拉 */ }
              if (!isValidDaily(st)) st = await fetchDailyJson(staticUrl, 15000).catch(() => null)
              if (isValidDaily(st)) payload = st
            }
          }
        } finally {
          clearTimeout(timer)
        }
      } catch { /* 探查失败就用后端数据 */ }
    }
    if (!payload) payload = await fetchDailyJson(staticUrl, 15000)
    if (!isValidDaily(payload)) throw new Error('资讯数据格式不对')
    data.value = payload
    weekly.value = data.value.weekly || null
    if (!weekly.value) {
      try {
        const w = await fetch(`${base}data/weekly.json?t=${Date.now()}`, { cache: 'no-store' })
        if (w.ok) weekly.value = await w.json()
      } catch { /* 本周整理还没生成时保持空 */ }
    }
    if (!data.value.sections?.some(s => s.id === sectionId.value)) {
      sectionId.value = data.value.sections[0].id
    }
  } catch (e) {
    error.value = e.message || '加载失败'
  } finally {
    loading.value = false
  }
}
function onKey(e) { if (e.key === 'Escape') closeLightbox() }
onMounted(() => {
  loadFavorites(); load()
  window.addEventListener('keydown', onKey)
  window.addEventListener('banyanbaum-auth-changed', onAuthChanged)
  window.addEventListener('banyanbaum-favorites-changed', onFavoritesChanged)
  if (getAuthToken()) {
    syncFavoritesMerge().then(() => loadFavorites()).catch(() => { /* 云端连不上时只用本机收藏 */ })
  }
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('banyanbaum-auth-changed', onAuthChanged)
  window.removeEventListener('banyanbaum-favorites-changed', onFavoritesChanged)
})

/* ---------- 每日 / 本周列表 ---------- */
const modeSections = computed(() =>
  mode.value === 'weekly' ? (weekly.value?.sections || []) : (data.value?.sections || []))
const section = computed(() =>
  modeSections.value.find(s => s.id === sectionId.value) || modeSections.value[0])

function sectionCount(sec) {
  return sec.categories.reduce((n, c) =>
    n + (c.subcategories
      ? c.subcategories.reduce((m, s) => m + s.count, 0)
      : (c.items?.length || 0)), 0)
}

const visibleSubs = computed(() => {
  if (!section.value?.categories[0]?.subcategories) return []
  const cats = catName.value === '全部'
    ? section.value.categories
    : section.value.categories.filter(c => c.name === catName.value)
  return cats.flatMap(c => c.subcategories.map(s => ({ ...s, cat: c.name })))
})

// 今日条目原文索引：本周归档条目若还是今日的，背面可读全文
const todayOriginal = computed(() => {
  const map = new Map()
  for (const sec of data.value?.sections || [])
    for (const cat of sec.categories)
      for (const sub of cat.subcategories)
        for (const it of sub.items) map.set(it.id, it)
  return map
})

const items = computed(() => {
  if (!section.value) return []
  const out = []
  if (mode.value === 'weekly') {
    for (const cat of section.value.categories) {
      if (catName.value !== '全部' && cat.name !== catName.value) continue
      for (const it of cat.items) {
        const today = todayOriginal.value.get(it.id)
        out.push({
          ...it, secName: section.value.name, cat: cat.name, sub: it.subcategory,
          original: today?.original || '',
          excerptOnly: today ? today.excerptOnly : true,
          truncated: today ? !!today.truncated : false,
          archiveOnly: !today,
        })
      }
    }
    return out
  }
  for (const cat of section.value.categories) {
    if (catName.value !== '全部' && cat.name !== catName.value) continue
    for (const sub of cat.subcategories) {
      if (subName.value !== '全部' && sub.name !== subName.value) continue
      for (const it of sub.items) {
        out.push({ ...it, secName: section.value.name, cat: cat.name, sub: sub.name })
      }
    }
  }
  return out
})

const selectedShortNote = computed(() => {
  if (subName.value === '全部') return ''
  const sub = visibleSubs.value.find(s => s.name === subName.value)
  return sub?.short ? `${sub.cat} · ${sub.name}：${sub.note}` : ''
})

function selectSection(id) {
  sectionId.value = id
  catName.value = '全部'
  subName.value = '全部'
}
function selectCat(name) {
  catName.value = name
  subName.value = '全部'
}
function selectSub(sub) {
  catName.value = sub.cat
  subName.value = sub.name
}
function toggle(id) {
  const next = new Set(flipped.value)
  next.has(id) ? next.delete(id) : next.add(id)
  flipped.value = next
}

function freshness(it) {
  if (!it.dateKnown) return '日期未标注'
  const base = data.value?.date ? new Date(data.value.date + 'T00:00:00') : new Date()
  const pub = new Date(it.publishedAt + 'T00:00:00')
  const days = Math.round((base - pub) / 86400000)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 30) return `${days} 天前`
  if (days < 365) return `${Math.floor(days / 30)} 个月前`
  return `${Math.floor(days / 365)} 年前`
}

/* ---------- 图片质量与配色色卡 ---------- */
// 旧收藏快照/旧数据里的装饰图不显示；新数据已由爬虫按尺寸过滤
const BAD_IMG_RE = /(logo|banner|qrcode|qr_code|二维码|sprite|placeholder|favicon|avatar|pingfangdi-default|[-_/]default\.(?:png|jpe?g|webp)(?:\?|#|$)|(^|[/_\-.])(ad|ads|icon|qr)([/_\-.]|$))/i
function badImageUrl(url) { return !url || BAD_IMG_RE.test(decodeURIComponent(url)) }

const COLOR_NAMES = {
  米白: '#F3EDE2', 奶白: '#FAF6EE', 象牙白: '#FFFFF0', 暖白: '#FAF3E7', 冷白: '#F4F7FA',
  奶油: '#FFF3D6', 白色: '#FFFFFF', 炭黑: '#2B2B2B', 黑色: '#1A1A1A', 深灰: '#5A5A5A',
  浅灰: '#C9CDD2', 灰色: '#8A8F98', 银色: '#C0C6CE', 金色: '#C9A227', 酒红: '#7B2230',
  砖红: '#B5503C', 玫红: '#D6336C', 红色: '#C0392B', 粉色: '#F2B8C6', 珊瑚: '#FF7F6B',
  橙色: '#E67E22', 焦糖: '#B4713B', 杏色: '#F5CBA7', 鹅黄: '#F7DC6F', 黄色: '#F1C40F',
  驼色: '#C19A6B', 卡其: '#B8A888', 棕色: '#7B4B2A', 咖色: '#6F4E37', 原木: '#C8A87C',
  木色: '#B08968', 墨绿: '#1E5631', 军绿: '#556B2F', 橄榄绿: '#808000', 豆绿: '#9CAF88',
  浅绿: '#A9DFBF', 绿色: '#2E7D52', 湖蓝: '#3E7CB1', 天蓝: '#7FB3D5', 雾蓝: '#8FA8C3',
  浅蓝: '#AED6F1', 深蓝: '#1B3A5C', 藏青: '#232946', 蓝色: '#2E6FB7', 青色: '#2AA198',
  紫色: '#7D5BA6',
  薄荷绿: '#A9D6C5', 牛油果绿: '#8A9A5B', 抹茶绿: '#A3B18A', 苔藓绿: '#6B7F59',
  樱花粉: '#FBDCE5', 雾粉: '#E7B7C8', 莲藕粉: '#E3BFC0', 蜜桃: '#FFCFB3',
  玫瑰金: '#B76E79', 香槟金: '#D9BE8C', 香槟: '#EAD9B0', 奶茶: '#C9A689',
  燕麦: '#DFCFB0', 摩卡: '#8A6D5A', 可可: '#6F4E37', 孔雀蓝: '#0F6F7A',
  宝蓝: '#2456C8', 电光蓝: '#2D7FF9', 午夜蓝: '#1B2A6B', 深紫: '#4B2E5E',
  葡萄紫: '#7B4B94', 勃艮第: '#722F37', 枫叶红: '#C0392B', 南瓜橙: '#D97A2B',
  姜黄: '#D9A441', 芥末黄: '#D8B13A', 柠檬黄: '#F7E463', 天空蓝: '#87CEEB',
  青花蓝: '#2C5F8A', 灰蓝: '#8FA3B8', 珍珠白: '#F8F5EE', 玄黑: '#111111',
}
const COLOR_RE = new RegExp(
  Object.keys(COLOR_NAMES).sort((a, b) => b.length - a.length).join('|'), 'g')
function paletteOf(it) {
  const out = [], seen = new Set()
  const push = (name, hex) => {
    if (!hex) return
    const hx = String(hex).toUpperCase()
    if (seen.has(hx)) return
    seen.add(hx); out.push({ name: name || hx, hex: hx })
  }
  // 先用已存的色卡，不足时再从标题/总结/原文里补（旧收藏、周整理条目同样适用）
  if (Array.isArray(it.palette)) {
    for (const c of it.palette) {
      const o = typeof c === 'string' ? { name: c, hex: c } : c
      if (o && o.hex) push(o.name || o.hex, o.hex)
      if (out.length >= 6) return out
    }
  }
  const text = `${it.title || ''}${it.summary || ''}${it.original || ''}`
  for (const m of text.matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    let hx = m[0].toUpperCase()
    if (hx.length === 4) hx = '#' + [...hx.slice(1)].map(c => c + c).join('')
    if (hx === '#FFFFFF' || hx === '#000000') continue
    push(hx, hx)
    if (out.length >= 6) return out
  }
  for (const m of text.matchAll(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi)) {
    const rgb = m.slice(1).map(Number)
    if (rgb.some(v => v > 255)) continue
    const hx = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()
    if (hx === '#FFFFFF' || hx === '#000000') continue
    push(hx, hx)
    if (out.length >= 6) return out
  }
  for (const m of text.matchAll(COLOR_RE)) {
    push(m[0], COLOR_NAMES[m[0]])
    if (out.length >= 6) break
  }
  return out
}
const copiedHex = ref('')
async function copyHex(hex) {
  try {
    await navigator.clipboard.writeText(hex)
    copiedHex.value = hex
    setTimeout(() => { if (copiedHex.value === hex) copiedHex.value = '' }, 1200)
  } catch { /* 剪贴板不可用时静默，色值本身可见 */ }
}

/* ---------- 卡片组件（三处共用） ---------- */
const NewsCard = defineComponent({
  props: { it: { type: Object, required: true } },
  setup(p) {
    const openOrig = (e, item) => { e.stopPropagation(); e.preventDefault(); openLightbox(item) }
    const miniSwatches = (cols, cls) => cols.length
      ? h('div', { class: cls || 'dn-mini-swatches' }, cols.map(c =>
          h('span', { class: 'dn-mini-swatch', key: c.hex, title: `${c.name} ${c.hex}`,
            style: { background: c.hex } })))
      : null
    const imgNode = item => h('img', {
      src: imgSrc(item.imageUrl), alt: item.title, loading: 'lazy',
      referrerpolicy: 'no-referrer', title: '点击放大',
      onError: () => imgErr.value.add(item.id),
      onLoad: e => {
        const { naturalWidth: w, naturalHeight: hgt } = e.target
        if (w && (w < 600 || hgt < 338 || w / hgt > 2.5 || w / hgt < 0.5)) {
          imgErr.value.add(item.id)
        }
      },
      onClick: e => openOrig(e, item),
    })
    const origBtn = (item, has) => has
      ? h('button', {
          class: 'dn-view-orig', type: 'button', title: '查看原文图',
          onClick: e => openOrig(e, item),
        }, '看原图')
      : null
    return () => {
      const it = p.it
      const hasImg = it.imageUrl && !badImageUrl(it.imageUrl)
        && !imgErr.value.has(it.id)
      const isColor = it.cat === '配色'
      const palette = isColor ? paletteOf(it) : []
      const showPalette = isColor && palette.length >= 3
      const visual = showPalette
        ? h('div', { class: 'dn-imgwrap dn-palette-wrap' }, [
            h('div', { class: 'dn-palette' }, palette.map(c =>
              h('button', {
                class: 'dn-swatch', key: c.hex, title: `复制 ${c.hex}`,
                style: { background: c.hex },
                onClick: e => { e.stopPropagation(); e.preventDefault(); copyHex(c.hex) },
              }, [
                h('span', { class: 'dn-swatch-name' }, c.name),
                h('span', { class: 'dn-swatch-hex' },
                  copiedHex.value === c.hex ? '已复制' : c.hex),
              ]))),
            origBtn(it, hasImg),
          ])
        : isColor && hasImg
          ? h('div', { class: 'dn-imgwrap dn-color-imgwrap' }, [
              imgNode(it),
              miniSwatches(palette),
              origBtn(it, hasImg),
            ])
          : isColor
            ? h('div', { class: 'dn-imgwrap' }, [
                h('div', { class: 'dn-imgfallback dn-color-fallback' }, [
                  h('span', it.sub),
                  miniSwatches(palette, 'dn-mini-swatches dn-mini-swatches-static'),
                ]),
              ])
            : hasImg
              ? h('div', { class: 'dn-imgwrap' }, [imgNode(it)])
              : (it.secName === '时尚'
                  ? h('div', { class: 'dn-imgwrap' }, [
                      h('div', { class: 'dn-imgfallback' }, it.sub),
                    ])
                  : null)
      const backText = it.original || it.summary || ''
      const backLabel = it.archiveOnly
        ? '归档条目 · 总结（全文见出处）'
        : (it.excerptOnly ? '原文节选'
          : (it.truncated ? '原文（长文截取，全文见出处）' : '原文'))
      return h('article', {
        class: ['dn-card', { flipped: flipped.value.has(it.id) }],
        role: 'button', tabindex: 0,
        onClick: () => toggle(it.id),
        onKeyup: e => { if (e.key === 'Enter') toggle(it.id) },
      }, [
        h('div', { class: 'dn-card-inner' }, [
          h('div', { class: 'dn-face dn-front' }, [
            visual,
            h('button', {
              class: ['dn-fav-btn', { on: favIds.value.has(it.id) }],
              title: favIds.value.has(it.id) ? '取消收藏' : '收藏，刷新不删',
              onClick: e => { e.stopPropagation(); toggleFav(it) },
            }, favIds.value.has(it.id) ? '★' : '☆'),
            h('div', { class: 'dn-body' }, [
              h('div', { class: 'dn-tags' }, [
                h('span', { class: 'dn-tag' },
                  `${it.cat} · ${it.sub}${it.favCategory ? ' · 📁' + it.favCategory : ''}`),
                h('span', { class: 'dn-fresh' }, freshness(it)),
              ]),
              h('h3', it.title),
              h('p', { class: 'dn-summary' }, it.summary),
              h('div', { class: 'dn-foot' }, [
                h('span', `${it.sourceName}${it.dateKnown ? ' · ' + it.publishedAt : ''}`),
                mode.value === 'favorites'
                  ? h('select', {
                      class: 'dn-fav-move', value: it.favCategory || '',
                      onClick: e => e.stopPropagation(),
                      onChange: e => moveFav(it, e.target.value),
                    }, [
                      h('option', { value: '' }, '移到分类…'),
                      ...favCustomCats.value.map(name =>
                        h('option', { value: name }, '📁 ' + name)),
                    ])
                  : h('span', { class: 'dn-flip-hint' }, '点卡片看原文 ↻'),
              ]),
            ]),
          ]),
          h('div', { class: 'dn-face dn-back' }, [
            h('div', { class: 'dn-back-head' }, [
              h('strong', backLabel),
              h('span', `${it.sourceName}${it.dateKnown ? ' · ' + it.publishedAt : ''} · ${freshness(it)}`),
            ]),
            h('div', {
              class: 'dn-original',
              onClick: e => e.stopPropagation(),
              onTouchmove: e => e.stopPropagation(),
            }, backText.split('\n\n').map((para, i) => h('p', { key: i }, para))),
            h('div', { class: 'dn-foot' }, [
              h('a', {
                href: it.sourceUrl, target: '_blank', rel: 'noopener noreferrer',
                onClick: e => e.stopPropagation(),
              }, '出处原文链接'),
              h('span', { class: 'dn-flip-hint' }, '点卡片翻回 ↻'),
            ]),
          ]),
        ]),
      ])
    }
  },
})
</script>

<style>
.daily-news { max-width: 960px; margin: 0 auto; }
.dn-head {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 12px; margin-bottom: 12px;
}
.dn-head h2 { font-size: 1.25rem; color: var(--text-primary); }
.dn-meta { font-size: 0.8125rem; color: var(--text-tertiary); margin-top: 4px; }
.dn-weekly-meta { margin: 0 2px 10px; line-height: 1.6; }
.dn-retry {
  flex: none; padding: 7px 14px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--accent, #356B57); font-size: 0.8125rem;
}
.dn-retry:disabled { opacity: 0.55; cursor: default; }
.dn-state {
  text-align: center; padding: 40px 16px; color: var(--text-tertiary);
  background: var(--bg-raised); border: 1px solid var(--border);
  border-radius: var(--radius); line-height: 1.7;
}
.dn-error { color: var(--text-secondary); }
.dn-error .dn-retry { margin-top: 10px; }

.dn-modes { display: flex; gap: 8px; margin-bottom: 12px; }
.dn-modes button {
  flex: 1; padding: 9px 6px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--accent, #356B57); background: transparent;
  color: var(--accent, #356B57); font-size: 0.9rem; font-weight: 600;
}
.dn-modes button.active { background: var(--accent, #356B57); color: #FAFBF7; }

.dn-tabs { display: flex; gap: 8px; margin-bottom: 10px; }
.dn-tabs button {
  flex: 1; padding: 10px 6px; border-radius: var(--radius); cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--text-secondary); font-size: 0.9375rem; font-weight: 500;
}
.dn-tabs button.active {
  background: var(--accent, #356B57); border-color: var(--accent, #356B57);
  color: #FAFBF7;
}
.dn-tab-count { font-size: 0.75rem; opacity: 0.75; margin-left: 5px; }

.dn-chips {
  display: flex; gap: 6px; overflow-x: auto; padding-bottom: 6px;
  margin-bottom: 4px; scrollbar-width: none;
}
.dn-chips::-webkit-scrollbar { display: none; }
.dn-chips button {
  flex: none; padding: 5px 12px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--text-secondary); font-size: 0.8125rem; white-space: nowrap;
}
.dn-chips button.active {
  border-color: var(--accent, #356B57); color: var(--accent, #356B57);
  font-weight: 600;
}
.dn-chips button.short { color: #B4652A; }
.dn-short-note { font-size: 0.8125rem; color: #B4652A; margin: 6px 2px 10px; }

.dn-fav-newcat { display: flex; gap: 8px; margin: 6px 0 4px; }
.dn-fav-newcat input {
  flex: 1; min-width: 0; padding: 7px 12px; border-radius: 999px;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--text-primary); font-size: 0.85rem;
}

.dn-account { margin: 0 0 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-raised); overflow: hidden; }
.dn-account-head { width: 100%; padding: 10px 14px; border: none; background: transparent; color: var(--accent, #356B57); font-size: 0.875rem; font-weight: 600; cursor: pointer; text-align: left; font-family: inherit; line-height: 1.5; }
.dn-account-body { padding: 0 14px 12px; }
.dn-account-hint { font-size: 0.75rem; color: var(--text-tertiary); line-height: 1.6; margin-bottom: 6px; }
.dn-account-input { display: block; width: 100%; box-sizing: border-box; margin-top: 8px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--text-primary); font-size: 0.875rem; font-family: inherit; }
.dn-account-input:focus { outline: 2px solid var(--accent, #356B57); outline-offset: 0; }
.dn-account-actions { display: flex; gap: 8px; margin-top: 10px; }
.dn-account-error { font-size: 0.75rem; color: #B3261E; margin-top: 8px; }
.dn-grid { display: grid; grid-template-columns: 1fr; gap: 12px; margin-top: 8px; }
@media (min-width: 640px) { .dn-grid { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 900px) { .dn-grid { grid-template-columns: repeat(3, 1fr); } }

.dn-card { perspective: 1200px; height: 380px; cursor: pointer; outline: none; }
.dn-card-inner {
  position: relative; width: 100%; height: 100%;
  transition: transform 0.55s cubic-bezier(0.2, 0.7, 0.3, 1);
  transform-style: preserve-3d;
}
.dn-card.flipped .dn-card-inner { transform: rotateY(180deg); }
.dn-face {
  position: absolute; inset: 0; overflow: hidden;
  backface-visibility: hidden; -webkit-backface-visibility: hidden;
  background: var(--card-bg, #FAFBF7);
  border: 1px solid var(--border); border-radius: var(--radius);
  display: flex; flex-direction: column;
}
.dn-back { transform: rotateY(180deg); padding: 14px; }

.dn-imgwrap { flex: none; height: 140px; background: var(--bg-muted, #EEF3EC); }
.dn-imgwrap img {
  width: 100%; height: 100%; object-fit: cover; display: block;
  cursor: zoom-in;
}
.dn-imgfallback {
  height: 100%; display: flex; align-items: center; justify-content: center;
  color: var(--accent, #356B57); font-size: 1.05rem; letter-spacing: 0.35em;
  background: linear-gradient(150deg, var(--bg-muted, #EEF3EC), var(--bg-raised, #FAFBF7));
}
.dn-imgwrap { position: relative; aspect-ratio: 16 / 10; height: auto; max-height: 150px; }
.dn-palette-wrap { background: var(--bg-muted, #EEF3EC); }
.dn-palette { display: flex; height: 100%; }
.dn-swatch {
  flex: 1; min-width: 0; border: none; cursor: copy; padding: 0 2px;
  display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
  gap: 1px; padding-bottom: 8px;
}
.dn-swatch-name, .dn-swatch-hex {
  font-size: 0.68rem; line-height: 1.25; white-space: nowrap;
  color: #25352A; background: rgba(250, 251, 247, 0.78);
  padding: 0 4px; border-radius: 4px;
}
.dn-swatch-hex { font-family: ui-monospace, monospace; font-size: 0.6rem; }
.dn-view-orig {
  position: absolute; right: 8px; bottom: 8px; z-index: 3;
  min-height: 34px; padding: 7px 14px; border-radius: 999px; cursor: zoom-in;
  border: 1px solid var(--border); background: rgba(250, 251, 247, 0.95);
  color: var(--accent, #356B57); font-size: 0.78rem; font-weight: 600;
  touch-action: manipulation;
}
.dn-mini-swatches {
  position: absolute; left: 8px; bottom: 8px; z-index: 2;
  display: flex; gap: 4px; pointer-events: none;
}
.dn-mini-swatch {
  width: 18px; height: 18px; border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}
.dn-mini-swatches-static { position: static; }
.dn-color-fallback { flex-direction: column; gap: 8px; }
.dn-view-orig-inline { position: static; letter-spacing: normal; }
.dn-fav-btn {
  position: absolute; top: 8px; right: 8px; z-index: 2;
  width: 34px; height: 34px; border-radius: 50%; cursor: pointer;
  border: 1px solid var(--border); background: rgba(250, 251, 247, 0.92);
  color: #B4652A; font-size: 1.05rem; line-height: 1;
}
.dn-fav-btn.on { color: #D97706; border-color: #D97706; }
.dn-fav-move {
  max-width: 46%; font-size: 0.75rem; color: var(--accent, #356B57);
  border: 1px solid var(--border); border-radius: 999px;
  background: var(--bg-raised); padding: 2px 6px;
}
.dn-body { flex: 1; display: flex; flex-direction: column; padding: 12px 14px; min-height: 0; }
.dn-tags {
  display: flex; justify-content: space-between; gap: 8px;
  font-size: 0.75rem; margin-bottom: 6px; padding-right: 36px;
}
.dn-tag { color: var(--accent, #356B57); font-weight: 600; }
.dn-fresh { color: var(--text-tertiary); flex: none; }
.dn-body h3 {
  font-size: 0.98rem; line-height: 1.45; color: var(--text-primary);
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical;
  overflow: hidden;
}
.dn-summary {
  margin-top: 7px; font-size: 0.85rem; line-height: 1.65;
  color: var(--text-secondary);
  display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical;
  overflow: hidden;
}
.dn-foot {
  margin-top: auto; padding-top: 9px;
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
  font-size: 0.75rem; color: var(--text-tertiary);
}
.dn-foot a { color: var(--accent, #356B57); text-decoration: none; }
.dn-flip-hint { flex: none; }

.dn-back-head {
  display: flex; justify-content: space-between; gap: 8px; flex: none;
  font-size: 0.78rem; color: var(--text-tertiary);
  padding-bottom: 8px; border-bottom: 1px solid var(--border);
}
.dn-back-head strong { color: var(--accent, #356B57); }
.dn-original {
  flex: 1; overflow-y: auto; min-height: 0; padding: 10px 2px;
  font-size: 0.87rem; line-height: 1.75; color: var(--text-primary);
  -webkit-overflow-scrolling: touch; cursor: text;
}
.dn-original p { margin-bottom: 0.8em; text-indent: 2em; }
.dn-generated {
  text-align: center; font-size: 0.75rem; color: var(--text-tertiary);
  margin: 16px 0 4px;
}

.dn-lightbox {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(20, 28, 23, 0.92);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 20px; cursor: zoom-out;
}
.dn-lightbox img {
  max-width: 96vw; max-height: 84vh; object-fit: contain;
  border-radius: 8px; cursor: default;
}
.dn-lightbox-close {
  position: absolute; top: 14px; right: 14px;
  width: 40px; height: 40px; border-radius: 50%; cursor: pointer;
  border: 1px solid rgba(255,255,255,0.4); background: rgba(0,0,0,0.35);
  color: #fff; font-size: 1rem;
}
.dn-lightbox-fallback {
  color: #EEF3EC; text-align: center; line-height: 1.7; font-size: 0.9rem;
}
.dn-lightbox-fallback a { color: #fff; text-decoration: underline; }
.dn-lightbox-cap {
  color: #EEF3EC; font-size: 0.85rem; margin-top: 12px;
  max-width: 92vw; text-align: center; line-height: 1.5;
}
</style>
