// 收藏同步：本机 localStorage 永远是主存（兜底），登录后额外跟云端合并同步。
// - 登录/手动同步时：本机和云端按 id 合并（同 id 留 savedAt 新的），合并结果写回两边。
// - 登录后的日常收藏变化：防抖后整份 PUT 本机当前状态，取消收藏才能在云端真的消失。
// - 没登录或云端连不上：只存本机，行为跟以前一样。
import { storageGet, storageSet } from './storage.js'
import { getAuthToken, fetchCloudFavorites, pushCloudFavorites } from './auth.js'

export const FAV_KEY = 'treebox-daily-favorites-v1'

export function readLocalFavorites() {
  try {
    const raw = storageGet(FAV_KEY)
    if (!raw) return { items: [], categories: [] }
    const parsed = JSON.parse(raw)
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
    }
  } catch {
    return { items: [], categories: [] }
  }
}

function dispatchFavoritesChanged() {
  try {
    window.dispatchEvent(new CustomEvent('banyanbaum-favorites-changed'))
  } catch { /* 非浏览器环境忽略 */ }
}

export function writeLocalFavorites(items, categories) {
  const ok = storageSet(FAV_KEY, JSON.stringify({ items, categories }))
  dispatchFavoritesChanged()
  return ok
}

export function mergeFavoriteSets(local, cloud) {
  const byId = new Map()
  for (const item of cloud?.items || []) {
    if (item?.id) byId.set(item.id, item)
  }
  for (const item of local?.items || []) {
    if (!item?.id) continue
    const existing = byId.get(item.id)
    // 同 id 留 savedAt 更新的快照；本地刚收藏的 savedAt 是现在，通常更新
    if (!existing || String(item.savedAt || '') >= String(existing.savedAt || '')) {
      byId.set(item.id, item)
    }
  }
  const items = [...byId.values()].sort((a, b) =>
    String(b.savedAt || '').localeCompare(String(a.savedAt || '')))
  const categories = [...new Set([
    ...(cloud?.categories || []),
    ...(local?.categories || []),
  ])]
  return { items, categories }
}

/** 登录后（或手动点同步）合并本机+云端，再整份推回云端并写回本机。 */
export async function syncFavoritesMerge() {
  if (!getAuthToken()) return { skipped: true }
  const local = readLocalFavorites()
  const cloud = await fetchCloudFavorites()
  const merged = mergeFavoriteSets(local, cloud)
  await pushCloudFavorites(merged.items, merged.categories)
  writeLocalFavorites(merged.items, merged.categories)
  return { ok: true, count: merged.items.length }
}

let pushTimer = null;

/** 收藏有变化时防抖往云端推当前整份状态；失败静默（本机已存），下次变化或登录再推。 */
export function scheduleFavoritesPush(items, categories) {
  if (!getAuthToken()) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    pushCloudFavorites(items, categories).catch(() => { /* 本机已是兜底，不打扰 */ })
  }, 800)
}
