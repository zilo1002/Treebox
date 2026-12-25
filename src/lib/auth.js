// 账号登录：邮箱密码注册/登录走后端接口（Turso 里的 users 表，密码只存哈希）。
// token 存在本机 localStorage，请求时用 Authorization 头带上；没登录不影响看资讯。
// 收藏同步在 favoritesSync.js 里，这里只管登录态本身。
import { storageGet, storageSet, storageRemove } from './storage.js'

export const API_BASE = (import.meta.env.VITE_DAILY_API_BASE || 'https://banyanbaum-backend.vercel.app').replace(/\/+$/, '')

const TOKEN_KEY = 'banyanbaum-auth-token'
const USER_KEY = 'banyanbaum-auth-user'

export function getAuthToken() {
  return storageGet(TOKEN_KEY) || ''
}

export function getAuthUser() {
  try {
    const raw = storageGet(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function dispatchAuthChanged() {
  try {
    window.dispatchEvent(new CustomEvent('banyanbaum-auth-changed', {
      detail: { user: getAuthUser() },
    }))
  } catch { /* 非浏览器环境忽略 */ }
}

export function saveAuthSession(token, user) {
  storageSet(TOKEN_KEY, token)
  storageSet(USER_KEY, JSON.stringify(user))
  dispatchAuthChanged()
}

export function clearAuthSession() {
  storageRemove(TOKEN_KEY)
  storageRemove(USER_KEY)
  dispatchAuthChanged()
}

async function apiCall(path, { method = 'GET', body, auth = false, keepSession = false } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getAuthToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    const err = new Error('网络连不上后端，检查网络后再试。')
    err.code = 'network_error'
    throw err
  }
  let data = {}
  try { data = await res.json() } catch { /* 非 JSON 响应按下面状态处理 */ }
  if (!res.ok) {
    const err = new Error(data?.error?.message || `请求失败（HTTP ${res.status}）`)
    err.code = data?.error?.code || `http_${res.status}`
    err.status = res.status
    err.data = data
    if (res.status === 401 && auth && !keepSession) clearAuthSession()
    throw err
  }
  return data
}

export async function registerAccount(email, password) {
  const data = await apiCall('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  })
  // 新注册先验证邮箱，不直接发会话；仅老后端若回 token 才保存
  if (data.token && data.user) saveAuthSession(data.token, data.user)
  return data
}

export async function loginAccount(email, password) {
  const data = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  })
  saveAuthSession(data.token, data.user)
  return data.user
}

export async function logoutAccount() {
  try {
    if (getAuthToken()) {
      await apiCall('/api/auth/logout', { method: 'POST', body: {}, auth: true })
    }
  } catch { /* 注销接口失败也清本机登录态，不卡住用户 */ } finally {
    clearAuthSession()
  }
}

/** 启动时确认本地 token 还有效；过期自动清掉登录态（收藏仍在本地，不受影响）。 */
export async function fetchCurrentUser() {
  if (!getAuthToken()) return null
  try {
    const data = await apiCall('/api/auth/me', { auth: true })
    if (data.user) {
      const merged = { ...(getAuthUser() || {}), ...data.user }
      storageSet(USER_KEY, JSON.stringify(merged))
      dispatchAuthChanged()
      return merged
    }
    return data.user || null
  } catch {
    return getAuthUser()
  }
}

export async function fetchCloudFavorites() {
  return apiCall('/api/favorites', { auth: true })
}

export async function pushCloudFavorites(items, categories) {
  return apiCall('/api/favorites', {
    method: 'PUT',
    body: { items, categories },
    auth: true,
  })
}

export function saveAuthUser(user) {
  if (!user) return
  const merged = { ...(getAuthUser() || {}), ...user }
  storageSet(USER_KEY, JSON.stringify(merged))
  dispatchAuthChanged()
}

export async function verifyEmailToken(token) {
  return apiCall('/api/auth/verify', { method: 'POST', body: { token } })
}

export async function resendVerification(email) {
  return apiCall('/api/auth/resend-verification', { method: 'POST', body: { email } })
}

export async function forgotPassword(email) {
  return apiCall('/api/auth/forgot-password', { method: 'POST', body: { email } })
}

export async function resetPassword(token, password) {
  return apiCall('/api/auth/reset-password', { method: 'POST', body: { token, password } })
}

export async function fetchProfile() {
  const data = await apiCall('/api/auth/profile', { auth: true })
  if (data.user) saveAuthUser(data.user)
  return data.user
}

export async function updateProfile(patch) {
  const data = await apiCall('/api/auth/profile', { method: 'PUT', body: patch, auth: true })
  if (data.user) saveAuthUser(data.user)
  return data.user
}

export async function changePassword(currentPassword, newPassword) {
  return apiCall('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
    auth: true,
    keepSession: true,
  })
}

export async function deleteAccount(password) {
  return apiCall('/api/auth/delete-account', {
    method: 'POST',
    body: { password },
    auth: true,
    keepSession: true,
  })
}
