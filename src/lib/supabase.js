// Supabase 客户端：只使用浏览器可公开的 Project URL + Publishable/Anon Key。
// 真正的数据权限靠数据库 RLS；千万不要把 service_role / secret key 放进前端或仓库。
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim()

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey)

// 邮件链接回到本站时会带 type=recovery/signup 等参数；先记下来，
// Supabase 换完 session 后账号页才知道该打开重置密码还是显示验证成功。
function readAuthCallbackType() {
  try {
    const search = new URLSearchParams(window.location.search)
    const fromSearch = search.get('type')
    if (fromSearch) return fromSearch
    const hash = window.location.hash || ''
    const hashQuery = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : hash.replace(/^#\/?/, '')
    return new URLSearchParams(hashQuery).get('type') || ''
  } catch {
    return ''
  }
}

export const authCallbackType = typeof window === 'undefined' ? '' : readAuthCallbackType()
export const authCallbackHadCode = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).has('code')

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'banyanbaum-supabase-auth',
      },
    })
  : null

export function getAuthRedirectUrl() {
  const base = import.meta.env.BASE_URL || '/'
  return `${window.location.origin}${base}#/account`
}

export function requireSupabase() {
  if (!supabase) {
    const err = new Error('Supabase 还没配置好：缺 Project URL 或 Publishable Key，暂时不能登录注册。')
    err.code = 'supabase_not_configured'
    throw err
  }
  return supabase
}
