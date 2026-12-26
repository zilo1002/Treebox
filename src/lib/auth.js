// 账号登录：注册/登录/邮箱验证/找回密码走 Supabase Auth；
// 个人信息与每日资讯收藏分别存 Supabase 的 profiles / favorites 表，并由 RLS 限制为本人读写。
// 没登录不影响看资讯和用工具；本机收藏仍是兜底，登录后才跟云端合并。
import { storageGet, storageSet, storageRemove } from './storage.js'
import { supabase, isSupabaseConfigured, requireSupabase, getAuthRedirectUrl } from './supabase.js'

// 换到 Supabase 后旧 Turso token 不再有效，所以缓存键也换新，避免把旧登录态误显示成已登录。
const TOKEN_KEY = 'banyanbaum-supabase-token'
const USER_KEY = 'banyanbaum-supabase-user'

let initializePromise = null
let authListenerStarted = false
const RECOVERY_KEY = 'banyanbaum-password-recovery'

export function isPasswordRecoveryPending() {
  try { return sessionStorage.getItem(RECOVERY_KEY) === '1' } catch { return false }
}

export function clearPasswordRecoveryPending() {
  try { sessionStorage.removeItem(RECOVERY_KEY) } catch { /* ignore */ }
}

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

let lastAuthEventKey = null

function dispatchAuthChanged() {
  try {
    const user = getAuthUser()
    const key = JSON.stringify(user)
    // 用户信息没变就不重复广播。否则监听方一刷新个人信息/同步收藏又触发广播，广播再触发刷新，套成死循环，把登录后输入框里刚输的内容不停冲掉。
    if (key === lastAuthEventKey) return
    lastAuthEventKey = key
    window.dispatchEvent(new CustomEvent('banyanbaum-auth-changed', {
      detail: { user },
    }))
  } catch { /* 非浏览器环境忽略 */ }
}

export function saveAuthSession(token, user) {
  if (token) storageSet(TOKEN_KEY, token)
  if (user) storageSet(USER_KEY, JSON.stringify(user))
  dispatchAuthChanged()
}

export function clearAuthSession() {
  storageRemove(TOKEN_KEY)
  storageRemove(USER_KEY)
  dispatchAuthChanged()
}

export function saveAuthUser(user) {
  if (!user) return
  const merged = { ...(getAuthUser() || {}), ...user }
  storageSet(USER_KEY, JSON.stringify(merged))
  dispatchAuthChanged()
  return merged
}

function normalizeError(error, fallback = '请求失败，请稍后再试。') {
  if (!error) return new Error(fallback)
  if (error.code === 'supabase_not_configured') return error

  const raw = String(error.message || error.msg || fallback)
  const lower = raw.toLowerCase()
  let message = raw
  let code = error.code || error.name || 'supabase_error'

  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    message = '邮箱还没验证，请先去邮箱点验证链接，或重发验证邮件后再登录。'
    code = 'email_not_verified'
  } else if (lower.includes('invalid login credentials')) {
    message = '邮箱或密码不对。'
    code = 'invalid_credentials'
  } else if (lower.includes('user already registered') || lower.includes('already been registered')) {
    message = '这个邮箱已经注册过了，可以直接登录；忘了密码就走找回密码。'
    code = 'user_already_registered'
  } else if (lower.includes('password should be') || lower.includes('weak password')) {
    message = '密码不符合要求，至少要 8 位。'
    code = 'weak_password'
  } else if (lower.includes('rate limit') || lower.includes('too many requests')) {
    message = '操作太频繁了，等一会儿再试。'
    code = 'rate_limited'
  } else if (lower.includes('failed to fetch') || lower.includes('network')) {
    message = '网络连不上 Supabase，检查网络后再试。'
    code = 'network_error'
  } else if (lower.includes('invalid') && (lower.includes('token') || lower.includes('otp') || lower.includes('code'))) {
    message = '链接已过期或已被使用，请重新申请。'
    code = 'invalid_token'
  }

  const err = new Error(message)
  err.code = code
  err.status = error.status
  err.cause = error
  return err
}

function throwIfError(error, fallback) {
  if (error) throw normalizeError(error, fallback)
}

const PROFILE_COLUMNS = 'id,email,display_name,avatar_emoji,avatar_color,avatar_url,created_at,updated_at'
const PROFILE_COLUMNS_LEGACY = 'id,email,display_name,avatar_emoji,avatar_color,created_at,updated_at'

function isMissingAvatarUrlColumn(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`
  return /42703|PGRST204/.test(text) && /avatar_url/.test(text)
}

function mapUser(authUser, profile = null, favorites = null) {
  if (!authUser) return null
  const meta = authUser.user_metadata || {}
  const previous = getAuthUser() || {}
  const sameUser = previous.id === authUser.id ? previous : {}
  const rawEmoji = profile?.avatar_emoji ?? meta.avatar_emoji ?? sameUser.avatarEmoji ?? ''
  const emojiIsImage = typeof rawEmoji === 'string' && rawEmoji.startsWith('data:image')
  return {
    ...sameUser,
    id: authUser.id,
    email: authUser.email || profile?.email || sameUser.email || '',
    displayName: profile?.display_name ?? meta.display_name ?? sameUser.displayName ?? '',
    // 上传的头像图片存 profiles.avatar_url（压缩后的 data URL）；老项目还没加这一列时回退存在 avatar_emoji 里，这里两种都认。
    avatarUrl: profile ? (profile.avatar_url ?? (emojiIsImage ? rawEmoji : '')) : (meta.avatar_url ?? sameUser.avatarUrl ?? ''),
    avatarEmoji: emojiIsImage ? '' : rawEmoji,
    avatarColor: profile?.avatar_color ?? meta.avatar_color ?? sameUser.avatarColor ?? '#356B57',
    emailVerified: Boolean(authUser.email_confirmed_at || authUser.confirmed_at),
    createdAt: authUser.created_at || profile?.created_at || sameUser.createdAt || null,
    favoritesCount: favorites ? (Array.isArray(favorites.items) ? favorites.items.length : 0) : sameUser.favoritesCount,
    favoritesUpdatedAt: favorites ? (favorites.updated_at || null) : sameUser.favoritesUpdatedAt,
  }
}

async function fetchProfileRow(userId) {
  const client = requireSupabase()
  let { data, error } = await client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()
  if (error && isMissingAvatarUrlColumn(error)) {
    ;({ data, error } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS_LEGACY)
      .eq('id', userId)
      .maybeSingle())
  }
  throwIfError(error, '读取个人信息失败。')
  return data
}

async function fetchFavoritesRow(userId) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('favorites')
    .select('user_id,items,categories,updated_at')
    .eq('user_id', userId)
    .maybeSingle()
  throwIfError(error, '读取云端收藏失败。')
  return data
}

async function ensureProfile(authUser) {
  if (!authUser) return null
  const client = requireSupabase()
  const meta = authUser.user_metadata || {}
  const { error } = await client.from('profiles').upsert({
    id: authUser.id,
    email: authUser.email || '',
    display_name: meta.display_name || '',
    avatar_emoji: meta.avatar_emoji || '',
    avatar_color: meta.avatar_color || '#356B57',
  }, { onConflict: 'id', ignoreDuplicates: true })
  throwIfError(error, '创建个人信息失败。')
  return fetchProfileRow(authUser.id)
}

async function applySession(session, { enrich = true } = {}) {
  if (!session?.user) {
    clearAuthSession()
    return null
  }

  // 云端保存的外观（主题色等）广播给 App 恢复，清浏览器后登录即可找回
  const cloudAppearance = session.user.user_metadata?.appearance
  if (cloudAppearance && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('banyanbaum:appearance', { detail: cloudAppearance }))
  }
  // 先用 Auth 用户信息恢复登录态；profiles 表还没建好时，登录本身也不该被拖垮。
  let user = mapUser(session.user)
  saveAuthSession(session.access_token || '', user)

  if (enrich) {
    try {
      const profile = await ensureProfile(session.user)
      let favorites = null
      try { favorites = await fetchFavoritesRow(session.user.id) } catch { /* 收藏表异常不影响登录态 */ }
      user = mapUser(session.user, profile, favorites)
      saveAuthSession(session.access_token || '', user)
    } catch { /* 个人信息表未就绪时保留 Auth 基本信息，保存资料/同步时会明确报错 */ }
  }
  return user
}

function startAuthListener() {
  if (!isSupabaseConfigured || authListenerStarted) return
  authListenerStarted = true
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      try { sessionStorage.setItem(RECOVERY_KEY, '1') } catch { /* ignore */ }
    }
    if (event === 'SIGNED_OUT' || !session) {
      clearAuthSession()
      return
    }
    // Supabase 明确提醒不要在回调里直接 await 其它 Supabase 请求，放到下一轮事件循环。
    setTimeout(() => { applySession(session).catch(() => {}) }, 0)
  })
}

/** 启动时恢复 Supabase session，并处理邮箱验证/找回密码链接带回来的 code。 */
export function initializeAuth() {
  if (!isSupabaseConfigured) return Promise.resolve(null)
  if (!initializePromise) {
    startAuthListener()
    initializePromise = (async () => {
      const { data, error } = await supabase.auth.getSession()
      throwIfError(error, '恢复登录状态失败。')
      return applySession(data.session)
    })().catch((error) => {
      initializePromise = null
      throw normalizeError(error, '恢复登录状态失败。')
    })
  }
  return initializePromise
}

async function requireSession() {
  const client = requireSupabase()
  await initializeAuth().catch(() => null)
  const { data, error } = await client.auth.getSession()
  throwIfError(error, '读取登录状态失败。')
  if (!data.session?.user) {
    clearAuthSession()
    const err = new Error('登录状态已失效，请重新登录。')
    err.code = 'not_authenticated'
    throw err
  }
  return data.session
}

export async function registerAccount(email, password) {
  const client = requireSupabase()
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: getAuthRedirectUrl() },
  })
  throwIfError(error, '注册失败。')

  if (data.session?.user) {
    const user = await applySession(data.session)
    return { token: data.session.access_token, user, mailConfigured: true }
  }

  // 开了邮箱验证时 signUp 不发 session；已注册邮箱也可能走这里，避免泄露账号是否存在。
  return { user: data.user ? mapUser(data.user) : null, mailConfigured: true }
}

export async function loginAccount(email, password) {
  const client = requireSupabase()
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  throwIfError(error, '登录失败。')
  return applySession(data.session)
}

export async function logoutAccount() {
  try {
    if (isSupabaseConfigured) await supabase.auth.signOut({ scope: 'local' })
  } catch { /* 注销接口失败也清本机登录态，不卡住用户 */ } finally {
    clearAuthSession()
  }
}

/** 启动时确认本地 Supabase session 还有效；过期自动清掉登录态。 */
export async function fetchCurrentUser() {
  if (!isSupabaseConfigured) return null
  const client = requireSupabase()
  await initializeAuth().catch(() => null)
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) {
    clearAuthSession()
    return null
  }
  const { data: sessionData } = await client.auth.getSession()
  return applySession(sessionData.session)
}

export async function fetchCloudFavorites() {
  const session = await requireSession()
  const row = await fetchFavoritesRow(session.user.id)
  return {
    items: Array.isArray(row?.items) ? row.items : [],
    categories: Array.isArray(row?.categories) ? row.categories : [],
    updatedAt: row?.updated_at || null,
  }
}

export async function pushCloudFavorites(items, categories) {
  const client = requireSupabase()
  const session = await requireSession()
  const payload = {
    user_id: session.user.id,
    items: Array.isArray(items) ? items : [],
    categories: Array.isArray(categories) ? categories : [],
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await client
    .from('favorites')
    .upsert(payload, { onConflict: 'user_id' })
    .select('user_id,items,categories,updated_at')
    .single()
  throwIfError(error, '同步收藏到 Supabase 失败。')
  saveAuthUser({
    favoritesCount: Array.isArray(data.items) ? data.items.length : 0,
    favoritesUpdatedAt: data.updated_at || payload.updated_at,
  })
  return {
    items: Array.isArray(data.items) ? data.items : [],
    categories: Array.isArray(data.categories) ? data.categories : [],
    updatedAt: data.updated_at || payload.updated_at,
  }
}

export async function verifyEmailToken(token) {
  const client = requireSupabase()
  const { data, error } = await client.auth.verifyOtp({
    token_hash: token,
    type: 'signup',
  })
  throwIfError(error, '邮箱验证失败。')
  const user = data.session ? await applySession(data.session) : mapUser(data.user)
  return { user }
}

export async function resendVerification(email) {
  const client = requireSupabase()
  const { data, error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: getAuthRedirectUrl() },
  })
  throwIfError(error, '重发验证邮件失败。')
  return data
}

export async function forgotPassword(email) {
  const client = requireSupabase()
  const { data, error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: getAuthRedirectUrl(),
  })
  throwIfError(error, '发送重置邮件失败。')
  return data
}

export async function resetPassword(_token, password) {
  const client = requireSupabase()
  // 找回密码链接回来后 Supabase 会建立 recovery session；新密码直接更新到当前账号。
  await requireSession()
  const { data, error } = await client.auth.updateUser({ password })
  throwIfError(error, '重置密码失败。')
  try { await client.auth.signOut({ scope: 'others' }) } catch { /* 其它设备下次刷新时失效 */ }
  try { await client.auth.signOut({ scope: 'local' }) } catch { /* 下面统一清本机状态 */ }
  clearPasswordRecoveryPending()
  clearAuthSession()
  return { user: mapUser(data.user) }
}

export async function fetchProfile() {
  const session = await requireSession()
  const profile = await ensureProfile(session.user)
  let favorites = null
  try { favorites = await fetchFavoritesRow(session.user.id) } catch { /* 收藏概况读不到不挡个人信息 */ }
  const user = mapUser(session.user, profile, favorites)
  saveAuthSession(session.access_token || '', user)
  return user
}

export async function updateProfile(patch) {
  const client = requireSupabase()
  const session = await requireSession()
  const avatarUrl = String(patch.avatarUrl || '').slice(0, 300000)
  const row = {
    id: session.user.id,
    email: session.user.email || '',
    display_name: String(patch.displayName || '').slice(0, 30),
    avatar_emoji: String(patch.avatarEmoji || '').slice(0, 16),
    avatar_color: String(patch.avatarColor || '#356B57').slice(0, 32),
    avatar_url: avatarUrl,
    updated_at: new Date().toISOString(),
  }
  let { data, error } = await client
    .from('profiles')
    .upsert(row, { onConflict: 'id' })
    .select(PROFILE_COLUMNS)
    .single()
  if (error && isMissingAvatarUrlColumn(error)) {
    // 项目还没加 avatar_url 列：图片先存进 avatar_emoji（读取时认 data:image），加列后下次保存自动迁过去。
    const legacyRow = { ...row }
    delete legacyRow.avatar_url
    if (avatarUrl.startsWith('data:image')) legacyRow.avatar_emoji = avatarUrl
    ;({ data, error } = await client
      .from('profiles')
      .upsert(legacyRow, { onConflict: 'id' })
      .select(PROFILE_COLUMNS_LEGACY)
      .single())
    if (!error) data = { ...data, avatar_url: avatarUrl }
  }
  throwIfError(error, '保存个人信息失败。')

  // 同步一份到 Auth metadata，换设备刚登录、profile 还没拉下来时也能先显示。
  try {
    await client.auth.updateUser({
      data: {
        display_name: row.display_name,
        avatar_emoji: row.avatar_emoji,
        avatar_color: row.avatar_color,
      },
    })
  } catch { /* profiles 表已保存成功，metadata 失败不回滚 */ }

  const user = mapUser(session.user, data)
  saveAuthSession(session.access_token || '', user)
  return user
}

async function verifyCurrentPassword(password) {
  const client = requireSupabase()
  const session = await requireSession()
  const email = session.user.email
  if (!email) {
    const err = new Error('当前账号没有邮箱，无法校验密码。')
    err.code = 'email_missing'
    throw err
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  throwIfError(error, '当前密码不对。')
  if (data.session) await applySession(data.session, { enrich: false })
  return data.session || session
}

export async function changePassword(currentPassword, newPassword) {
  const client = requireSupabase()
  await verifyCurrentPassword(currentPassword)
  const { data, error } = await client.auth.updateUser({ password: newPassword })
  throwIfError(error, '修改密码失败。')
  try { await client.auth.signOut({ scope: 'others' }) } catch { /* 其它设备下次刷新时失效 */ }
  return { user: mapUser(data.user) }
}

export async function deleteAccount(password) {
  const client = requireSupabase()
  await verifyCurrentPassword(password)
  // 前端 publishable key 不能直接删 Auth 用户；数据库里预置了只能删自己的 RPC。
  const { error } = await client.rpc('delete_current_user')
  throwIfError(error, '注销账号失败。')
  try { await client.auth.signOut({ scope: 'local' }) } catch { /* 账号已删，统一清本机状态 */ }
  clearAuthSession()
  return { ok: true }
}


/** 把外观设置（主题色/背景色/文字色等）存到账号云端，清浏览器后登录自动恢复。 */
export async function saveAppearanceToCloud(appearance) {
  if (!isSupabaseConfigured) return false
  const { data } = await supabase.auth.getSession()
  if (!data.session?.user) return false
  const { error } = await supabase.auth.updateUser({ data: { appearance } })
  return !error
}
