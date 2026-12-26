import { defineStore } from 'pinia'
import { storageGet, storageSet } from '../lib/storage.js'
import { ref, computed, watch } from 'vue'
import { defaultCategories } from '../data/tools'

const DATA_VERSION = 6  // 每次改数据结构就加 1

function loadState() {
  try {
    const raw = storageGet('toolbox_v1') // 网页本地存储
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.version !== DATA_VERSION) return null
      return parsed
    }
  } catch {}
  return null
}

/**
 * 合并默认分类中的新工具到用户本地缓存
 * 保留用户的自定义分类和修改，只补充新增的工具
 */
function mergeCategories(savedCats, defaultCats) {
  if (!savedCats || !defaultCats) return defaultCats

  const merged = savedCats.map(sc => ({ ...sc, tools: [...sc.tools] }))

  defaultCats.forEach(dc => {
    const existing = merged.find(c => c.id === dc.id)
    if (existing) {
      // 分类已存在，补充新增的工具
      dc.tools.forEach(dt => {
        if (!existing.tools.find(t => t.id === dt.id)) {
          existing.tools.push({ ...dt })
        }
      })
      // 同步更新分类元数据（名称、图标、颜色可能已更新）
      existing.name = dc.name
      existing.icon = dc.icon
      existing.color = dc.color
    } else {
      // 全新分类，直接添加
      merged.push({ ...dc, tools: dc.tools.map(t => ({ ...t })) })
    }
  })

  return merged
}

export const useAppStore = defineStore('app', () => {
  const saved = loadState()

  const categories = ref(mergeCategories(saved?.categories, defaultCategories))
  const favorites = ref(saved?.favorites || [])
  const theme = ref(saved?.theme || 'auto')
  const accent = ref(saved?.accent || '#356B57')
  const grid = ref(saved?.grid || '3x3')
  const navGrid = ref(saved?.navGrid || '2xn')
  const radius = ref(saved?.radius ?? 12)

  // === 信封状态：用 sessionStorage 判断是否是新会话 ===
  // 新会话（关闭标签后重新打开）→ 显示信封
  // 同一会话中刷新 → 不显示信封，保持当前页面
  let sessionOpened = null
  try { sessionOpened = sessionStorage.getItem('toolbox_session_opened') } catch { /* 存储被禁时按新会话处理，不白屏 */ }
  const opened = ref(sessionOpened ? true : false)

  // === 新增 ===
  const bgColor = ref(saved?.bgColor || '')
  const textColor = ref(saved?.textColor || '')
  const navColor = ref(saved?.navColor || '')
  const cardColor = ref(saved?.cardColor || '')
  const splashBgColor = ref(saved?.splashBgColor || '')
  const splashEnvelopeColor = ref(saved?.splashEnvelopeColor || '')
  const locale = ref(saved?.locale || 'auto')
  const bgAnimation = ref(saved?.bgAnimation || '')
  const fontSize = ref(saved?.fontSize ?? 16)
  const enableGlass = ref(saved?.enableGlass ?? false)
  const reduceMotion = ref(saved?.reduceMotion ?? false)

  const isDark = computed(() => {
    if (theme.value === 'dark') return true
    if (theme.value === 'light') return false
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  const allTools = computed(() => {
    const list = []
    categories.value.forEach(c => {
      c.tools.forEach(t => list.push({ ...t, categoryId: c.id, categoryName: c.name }))
    })
    return list
  })

  const favTools = computed(() => {
    return allTools.value.filter(t => favorites.value.includes(t.id))
  })

  function toggleFav(toolId) {
    const idx = favorites.value.indexOf(toolId)
    if (idx >= 0) favorites.value.splice(idx, 1)
    else favorites.value.push(toolId)
    persist()
  }

  function isFav(toolId) {
    return favorites.value.includes(toolId)
  }

  function addCategory(cat) {
    categories.value.push(cat)
    persist()
  }

  function addTool(categoryId, tool) {
    const cat = categories.value.find(c => c.id === categoryId)
    if (cat) {
      cat.tools.push(tool)
      persist()
    }
  }

  function findTool(toolId) {
    for (const c of categories.value) {
      const t = c.tools.find(x => x.id === toolId)
      if (t) return { ...t, categoryId: c.id, categoryName: c.name }
    }
    return null
  }

  function findCategory(catId) {
    return categories.value.find(c => c.id === catId)
  }

  function persist() {
    try {
    storageSet('toolbox_v1', JSON.stringify({
      version: DATA_VERSION,
      categories: categories.value,
      favorites: favorites.value,
      theme: theme.value,
      accent: accent.value,
      grid: grid.value,
      navGrid: navGrid.value,
      radius: radius.value,
      // opened 不再持久化，由 sessionStorage 控制
      bgColor: bgColor.value,
      textColor: textColor.value,
      navColor: navColor.value,
      cardColor: cardColor.value,
      splashBgColor: splashBgColor.value,
      splashEnvelopeColor: splashEnvelopeColor.value,
      locale: locale.value,
      bgAnimation: bgAnimation.value,
      fontSize: fontSize.value,
      enableGlass: enableGlass.value,
      reduceMotion: reduceMotion.value,
    }))
    } catch { /* 存储满/被禁时只放弃持久化，不让 watcher 抛错 */ }
  }

  watch([
    categories, favorites, theme, accent, grid, navGrid, radius,
    bgColor, textColor, navColor, cardColor, splashBgColor, splashEnvelopeColor, locale, bgAnimation, fontSize, enableGlass, reduceMotion
  ], persist, { deep: true })

  return {
    categories, favorites, theme, accent, grid, navGrid, radius, opened,
    bgColor, textColor, navColor, cardColor, splashBgColor, splashEnvelopeColor, locale, bgAnimation, fontSize, enableGlass, reduceMotion,
    isDark, allTools, favTools,
    toggleFav, isFav, addCategory, addTool,
    findTool, findCategory, persist,
  }
})