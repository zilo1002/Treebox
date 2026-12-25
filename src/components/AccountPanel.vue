<template>
  <div class="account-panel">
    <button class="account-head" @click="open = !open">
      <span v-if="isLoggedIn">{{ headLabel }} {{ open ? '▴' : '▾' }}</span>
      <span v-else>登录 / 注册 · 同步到云端，换设备能拉回来 {{ open ? '▴' : '▾' }}</span>
    </button>
    <div v-if="open" class="account-body">
      <p v-if="accountBusy" class="account-hint">{{ $t('settings.accountBusyHint') }}</p>
      <template v-if="isLoggedIn && mode !== 'reset'">
        <div class="profile-head">
          <div class="avatar" :style="{ background: avatarBg }">{{ avatarText }}</div>
          <div class="profile-head-text">
            <div class="profile-name">{{ profileForm.displayName || authUser.email }}</div>
            <div class="profile-sub">{{ authUser.email }}</div>
            <div class="badge">{{ authUser.emailVerified === false ? $t('settings.unverified') : $t('settings.verified') }}</div>
          </div>
        </div>
        <div class="logout-row">
          <button class="account-btn logout-btn" :disabled="accountBusy" @click="doLogout">{{ $t('settings.logout') }}</button>
          <span class="logout-hint">{{ $t('settings.logoutHint') }}</span>
        </div>
        <p class="account-hint">{{ props.note || $t('settings.accountLoggedInHint') }}</p>
        <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>

        <div class="section-title">{{ $t('settings.profileTitle') }}</div>
        <label class="field-label">{{ $t('settings.displayName') }}</label>
        <input v-model.trim="profileForm.displayName" class="account-input" :placeholder="$t('settings.displayNamePlaceholder')" maxlength="30" @focus="profileEditing = true" @input="profileEditing = true" @blur="profileEditing = profileDirty" />
        <label class="field-label">{{ $t('settings.avatarEmoji') }}</label>
        <input v-model.trim="profileForm.avatarEmoji" class="account-input" :placeholder="$t('settings.avatarEmojiPlaceholder')" @focus="profileEditing = true" @input="profileEditing = true" @blur="profileEditing = profileDirty" />
        <label class="field-label">{{ $t('settings.avatarColor') }}</label>
        <div class="color-row">
          <input v-model="profileForm.avatarColor" type="color" class="color-input" @input="profileEditing = true" />
          <input v-model.trim="profileForm.avatarColor" class="account-input color-text" placeholder="#356B57" @focus="profileEditing = true" @input="profileEditing = true" @blur="profileEditing = profileDirty" />
        </div>
        <p v-if="profileDirty" class="account-hint account-ok">{{ $t('settings.profileUnsaved') }}</p>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy || !profileDirty" @click="saveProfile">{{ $t('settings.saveProfile') }}</button>
        </div>

        <div class="info-list">
          <div class="info-row"><span>{{ $t('settings.emailLabel') }}</span><strong>{{ authUser.email }}</strong></div>
          <div class="info-row"><span>{{ $t('settings.registeredAt') }}</span><strong>{{ fmtDate(authUser.createdAt) }}</strong></div>
          <div class="info-row"><span>{{ $t('settings.favoritesOverview') }}</span><strong>{{ $t('settings.cloudFavorites', { count: cloudFavCount }) }} · {{ $t('settings.localFavorites', { count: localFavCount }) }}</strong></div>
          <div class="info-row"><span>{{ $t('settings.lastSyncedLabel') }}</span><strong>{{ favoritesUpdatedAt ? fmtDate(favoritesUpdatedAt) : $t('settings.neverSynced') }}</strong></div>
        </div>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="manualSync">{{ $t('settings.syncFavorites') }}</button>
        </div>

        <div class="section-title">{{ $t('settings.changePassword') }}</div>
        <input v-model="changeForm.current" type="password" class="account-input" :placeholder="$t('settings.currentPasswordPlaceholder')" autocomplete="current-password" />
        <input v-model="changeForm.next" type="password" class="account-input" :placeholder="$t('settings.newPasswordPlaceholder')" autocomplete="new-password" />
        <input v-model="changeForm.confirm" type="password" class="account-input" :placeholder="$t('settings.confirmPasswordPlaceholder')" autocomplete="new-password" @keyup.enter="doChangePassword" />
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="doChangePassword">{{ $t('settings.changePasswordBtn') }}</button>
        </div>

        <div class="danger-zone">
          <div class="section-title danger-title">{{ $t('settings.deleteAccount') }}</div>
          <p class="account-hint">{{ $t('settings.deleteAccountWarning') }}</p>
          <input v-model="deleteForm.password" type="password" class="account-input" :placeholder="$t('settings.deletePasswordPlaceholder')" autocomplete="current-password" />
          <p v-if="confirmDelete" class="account-error">{{ $t('settings.deleteConfirmAgain') }}</p>
          <div class="account-actions">
            <button v-if="!confirmDelete" class="account-btn danger-btn" :disabled="accountBusy" @click="doDeleteAccount">{{ $t('settings.deleteAccountBtn') }}</button>
            <template v-else>
              <button class="account-btn danger-btn" :disabled="accountBusy" @click="doDeleteAccount">{{ $t('settings.deleteAccountBtn') }}</button>
              <button class="account-btn" :disabled="accountBusy" @click="confirmDelete = false">{{ $t('cancel') }}</button>
            </template>
          </div>
        </div>
      </template>

      <template v-else-if="mode === 'forgot'">
        <p class="account-hint">{{ $t('settings.forgotPasswordHint') }}</p>
        <input v-model.trim="accountEmail" type="email" class="account-input" :placeholder="$t('settings.emailPlaceholder')" autocomplete="username" />
        <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="doForgot">{{ $t('settings.sendResetEmail') }}</button>
          <button class="account-btn" :disabled="accountBusy" @click="mode = 'login'">{{ $t('settings.backToLogin') }}</button>
        </div>
      </template>

      <template v-else-if="mode === 'reset'">
        <p class="account-hint">{{ $t('settings.resetPasswordHint') }}</p>
        <input v-model="resetForm.next" type="password" class="account-input" :placeholder="$t('settings.newPasswordPlaceholder')" autocomplete="new-password" />
        <input v-model="resetForm.confirm" type="password" class="account-input" :placeholder="$t('settings.confirmPasswordPlaceholder')" autocomplete="new-password" @keyup.enter="doReset" />
        <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="doReset">{{ $t('settings.resetPasswordBtn') }}</button>
          <button class="account-btn" :disabled="accountBusy" @click="mode = 'login'">{{ $t('settings.backToLogin') }}</button>
        </div>
      </template>

      <template v-else>
        <p class="account-hint">{{ props.note || $t('settings.accountHint') }}</p>
        <input v-model.trim="accountEmail" type="email" class="account-input" :placeholder="$t('settings.emailPlaceholder')" autocomplete="username" />
        <input v-model="accountPassword" type="password" class="account-input" :placeholder="$t('settings.passwordPlaceholder')" autocomplete="current-password" @keyup.enter="doLogin" />
        <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="doLogin">{{ $t('settings.login') }}</button>
          <button class="account-btn" :disabled="accountBusy" @click="doRegister">{{ $t('settings.register') }}</button>
        </div>
        <div class="account-actions link-row">
          <button class="link-btn" :disabled="accountBusy" @click="mode = 'forgot'">{{ $t('settings.forgotPassword') }}</button>
          <button v-if="showResend" class="link-btn" :disabled="accountBusy" @click="doResend">{{ $t('settings.resendVerification') }}</button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  getAuthUser, initializeAuth, isPasswordRecoveryPending, registerAccount, loginAccount, logoutAccount, clearAuthSession,
  resendVerification, forgotPassword, resetPassword,
  fetchProfile, updateProfile, changePassword, deleteAccount,
} from '../lib/auth.js'
import { authCallbackType, authCallbackHadCode } from '../lib/supabase.js'
import { syncFavoritesMerge, readLocalFavorites } from '../lib/favoritesSync.js'

const { t } = useI18n()
const props = defineProps({ note: { type: String, default: '' } })
const open = defineModel('open', { default: false })

const authUser = ref(getAuthUser())
const isLoggedIn = computed(() => !!authUser.value)
const accountEmail = ref('')
const accountPassword = ref('')
const accountBusy = ref(false)
const accountMsg = ref('')
const accountError = ref('')
const mode = ref('login')
const showResend = ref(false)
const resetToken = ref('')
const cloudFavCount = ref(0)
const favoritesUpdatedAt = ref(null)
const favVersion = ref(0)
const profileForm = ref({ displayName: '', avatarEmoji: '', avatarColor: '#356B57' })
const profileEditing = ref(false)
const profileDirty = computed(() => {
  const u = authUser.value
  if (!u) return false
  return profileForm.value.displayName !== (u.displayName || '')
    || profileForm.value.avatarEmoji !== (u.avatarEmoji || '')
    || (profileForm.value.avatarColor || '#356B57') !== (u.avatarColor || '#356B57')
})
const changeForm = ref({ current: '', next: '', confirm: '' })
const resetForm = ref({ next: '', confirm: '' })
const deleteForm = ref({ password: '' })
const confirmDelete = ref(false)

const localFavCount = computed(() => { void favVersion.value; return readLocalFavorites().items.length })
const headLabel = computed(() => {
  const u = authUser.value || {}
  const name = u.displayName || u.email || ''
  return u.avatarEmoji ? `${u.avatarEmoji} ${name}` : name
})
const avatarText = computed(() => {
  const u = authUser.value || {}
  if (u.avatarEmoji || profileForm.value.avatarEmoji) return u.avatarEmoji || profileForm.value.avatarEmoji
  const seed = profileForm.value.displayName || u.displayName || u.email || ''
  return seed ? [...seed][0].toUpperCase() : '?'
})
const avatarBg = computed(() => profileForm.value.avatarColor || authUser.value?.avatarColor || '#356B57')

function fmtDate(v) {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString()
}
function errText(e) {
  const code = e?.code || ''
  if (code === 'email_not_verified') return t('settings.verifyRequired')
  if (code === 'mail_not_configured') return t('settings.mailNotConfigured')
  if (code === 'invalid_token') return t('settings.tokenInvalid')
  return e?.message || t('settings.login')
}
function syncProfileForm(userChanged = false) {
  const u = authUser.value
  if (!u) return
  if (typeof u.favoritesCount === 'number') cloudFavCount.value = u.favoritesCount
  if (u.favoritesUpdatedAt !== undefined) favoritesUpdatedAt.value = u.favoritesUpdatedAt
  // 正在改昵称/头像时，后台刷新（token 续期、收藏计数变化等同账号广播）不许把表单冲回旧值；只有换账号、刚登录恢复或保存成功后才整体同步表单。
  if (profileEditing.value && !userChanged) return
  profileForm.value = {
    displayName: u.displayName || '',
    avatarEmoji: u.avatarEmoji || '',
    avatarColor: u.avatarColor || '#356B57',
  }
}
let profileRefreshPromise = null
function refreshProfile() {
  if (!getAuthUser()) return Promise.resolve(null)
  // 同一时刻只跑一次个人信息刷新，避免广播和手动刷新叠成并发请求互相覆盖表单。
  if (profileRefreshPromise) return profileRefreshPromise
  profileRefreshPromise = (async () => {
    try {
      const u = await fetchProfile()
      if (u) { authUser.value = { ...(authUser.value || {}), ...u }; syncProfileForm() }
      return u
    } catch {
      return null // 本机存档仍可显示
    } finally {
      profileRefreshPromise = null
    }
  })()
  return profileRefreshPromise
}
function onAuthChanged() {
  const prevId = authUser.value?.id || null
  authUser.value = getAuthUser()
  const nextId = authUser.value?.id || null
  if (!authUser.value) {
    accountEmail.value = ''; accountPassword.value = ''; accountMsg.value = ''
    confirmDelete.value = false; deleteForm.password = ''
    cloudFavCount.value = 0; favoritesUpdatedAt.value = null
    profileEditing.value = false
  } else {
    const userChanged = prevId !== nextId
    syncProfileForm(userChanged)
    // 只在登录身份真的变了（登入/登出/换号）时才拉个人信息；同账号普通广播不再触发刷新，否则刷新保存又广播、广播又刷新，死循环冲掉输入。
    if (userChanged) refreshProfile()
  }
}
function onFavChanged() { favVersion.value++ }

function readHashParams() {
  const h = window.location.hash || ''
  const i = h.indexOf('?')
  if (i < 0) return {}
  try { return Object.fromEntries(new URLSearchParams(h.slice(i + 1))) } catch { return {} }
}
function cleanAuthUrl() {
  try {
    const url = new URL(window.location.href)
    for (const key of ['code', 'type', 'token_hash', 'error', 'error_code', 'error_description']) {
      url.searchParams.delete(key)
    }
    url.hash = '#/account'
    window.history.replaceState(null, '', url.toString())
  } catch { /* ignore */ }
}
async function handleLinkParams() {
  const params = readHashParams()
  const callbackType = authCallbackType || params.type || ''
  accountBusy.value = true
  try {
    // Supabase 邮件链接会先换成 session；recovery session 也算已登录，
    // 所以要靠 callback type 把界面切到重置密码，而不是个人信息页。
    await initializeAuth()
    authUser.value = getAuthUser()
    if (callbackType === 'recovery' || isPasswordRecoveryPending()) {
      resetToken.value = 'supabase-recovery'; mode.value = 'reset'; open.value = true
      accountError.value = ''
    } else if ((callbackType === 'signup' || callbackType === 'email_change' || authCallbackHadCode) && authUser.value) {
      open.value = true
      accountEmail.value = authUser.value.email || accountEmail.value
      accountMsg.value = t('settings.verifySuccess'); accountError.value = ''
      syncProfileForm()
    } else if (params.verify || params.reset) {
      // 旧 Turso 邮件链接在切到 Supabase 后不再有效，明确提示重新申请。
      open.value = true
      accountError.value = t('settings.tokenInvalid')
    }
  } catch (e) {
    if (callbackType || params.verify || params.reset) {
      open.value = true
      accountError.value = errText(e)
    }
  } finally {
    accountBusy.value = false
    if (callbackType || authCallbackHadCode || params.verify || params.reset) cleanAuthUrl()
  }
}

async function submitAuth(kind) {
  accountMsg.value = ''; accountError.value = ''; showResend.value = false
  if (!accountEmail.value || !accountPassword.value) { accountError.value = t('settings.emailPasswordRequired'); return }
  if (accountPassword.value.length < 8) { accountError.value = t('settings.passwordTooShort'); return }
  accountBusy.value = true
  try {
    if (kind === 'register') {
      const data = await registerAccount(accountEmail.value, accountPassword.value)
      authUser.value = getAuthUser()
      if (data?.token && authUser.value) {
        try { await syncFavoritesMerge() } catch { /* ignore */ }
        accountMsg.value = t('settings.registerSuccess')
      } else {
        accountPassword.value = ''
        showResend.value = true
        accountMsg.value = data?.mailConfigured ? t('settings.verifyMailSent') : t('settings.verifyMailNotConfigured')
        return
      }
    } else {
      await loginAccount(accountEmail.value, accountPassword.value)
      authUser.value = getAuthUser(); syncProfileForm()
      try { await syncFavoritesMerge() } catch { /* ignore */ }
      favVersion.value++
      accountMsg.value = t('settings.loginSuccess')
    }
    accountPassword.value = ''
    await refreshProfile()
  } catch (e) {
    if (e?.code === 'email_not_verified') showResend.value = true
    accountError.value = errText(e)
  } finally { accountBusy.value = false }
}
function doLogin() { submitAuth('login') }
function doRegister() { submitAuth('register') }

async function doResend() {
  accountMsg.value = ''; accountError.value = ''
  if (!accountEmail.value) { accountError.value = t('settings.emailPasswordRequired'); return }
  accountBusy.value = true
  try { await resendVerification(accountEmail.value); accountMsg.value = t('settings.resendSent') }
  catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
async function doForgot() {
  accountMsg.value = ''; accountError.value = ''
  if (!accountEmail.value) { accountError.value = t('settings.emailPasswordRequired'); return }
  accountBusy.value = true
  try { await forgotPassword(accountEmail.value); accountMsg.value = t('settings.resetMailSentGeneric') }
  catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
async function doReset() {
  accountMsg.value = ''; accountError.value = ''
  if (resetForm.value.next.length < 8) { accountError.value = t('settings.passwordTooShort'); return }
  if (resetForm.value.next !== resetForm.value.confirm) { accountError.value = t('settings.passwordMismatch'); return }
  accountBusy.value = true
  try {
    await resetPassword(resetToken.value, resetForm.value.next)
    authUser.value = null
    accountMsg.value = t('settings.resetSuccess')
    mode.value = 'login'; resetToken.value = ''
    resetForm.value = { next: '', confirm: '' }
  } catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}

async function saveProfile() {
  accountBusy.value = true; accountMsg.value = ''; accountError.value = ''
  try {
    const u = await updateProfile({
      displayName: profileForm.value.displayName,
      avatarEmoji: profileForm.value.avatarEmoji,
      avatarColor: profileForm.value.avatarColor,
    })
    if (u) { authUser.value = { ...(authUser.value || {}), ...u } }
    profileEditing.value = false
    syncProfileForm(true)
    accountMsg.value = t('settings.profileSaved')
  } catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
async function doChangePassword() {
  accountMsg.value = ''; accountError.value = ''
  if (!changeForm.value.current) { accountError.value = t('settings.currentPasswordRequired'); return }
  if (changeForm.value.next.length < 8) { accountError.value = t('settings.passwordTooShort'); return }
  if (changeForm.value.next !== changeForm.value.confirm) { accountError.value = t('settings.passwordMismatch'); return }
  accountBusy.value = true
  try {
    await changePassword(changeForm.value.current, changeForm.value.next)
    changeForm.value = { current: '', next: '', confirm: '' }
    accountMsg.value = t('settings.passwordChanged')
  } catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
async function doDeleteAccount() {
  accountMsg.value = ''; accountError.value = ''
  if (!deleteForm.password) { accountError.value = t('settings.deletePasswordRequired'); return }
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  accountBusy.value = true
  try {
    await deleteAccount(deleteForm.password)
    clearAuthSession()
    authUser.value = null
    deleteForm.password = ''; confirmDelete.value = false
    accountMsg.value = t('settings.accountDeleted')
  } catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
async function doLogout() {
  accountBusy.value = true; accountMsg.value = ''; accountError.value = ''
  try {
    // logoutAccount 走 Supabase signOut({scope:'local'}) 并清本机登录态（TOKEN/USER），不碰本机收藏 key；退出后底部图标靠同一广播回到「登录注册」。
    await logoutAccount()
    authUser.value = getAuthUser()
    accountEmail.value = ''; accountPassword.value = ''
    changeForm.value = { current: '', next: '', confirm: '' }
    deleteForm.password = ''; confirmDelete.value = false
    resetForm.value = { next: '', confirm: '' }; resetToken.value = ''
    mode.value = 'login'; showResend.value = false
    profileEditing.value = false
    favVersion.value++
    accountMsg.value = t('settings.logoutSuccess')
  } catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
async function manualSync() {
  accountBusy.value = true; accountMsg.value = ''; accountError.value = ''
  try {
    await syncFavoritesMerge(); favVersion.value++
    await refreshProfile()
    accountMsg.value = t('settings.syncSuccess')
  } catch (e) { accountError.value = errText(e) }
  finally { accountBusy.value = false }
}
onMounted(async () => {
  window.addEventListener('banyanbaum-auth-changed', onAuthChanged)
  window.addEventListener('banyanbaum-favorites-changed', onFavChanged)
  syncProfileForm()
  await handleLinkParams()
  if (getAuthUser()) await refreshProfile()
})
onUnmounted(() => {
  window.removeEventListener('banyanbaum-auth-changed', onAuthChanged)
  window.removeEventListener('banyanbaum-favorites-changed', onFavChanged)
})
</script>

<style scoped>
.account-panel { margin: 0 0 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-raised); overflow: hidden; }
.account-head { width: 100%; padding: 10px 14px; border: none; background: transparent; color: var(--accent, #356B57); font-size: 0.875rem; font-weight: 600; cursor: pointer; text-align: left; font-family: inherit; line-height: 1.5; }
.account-body { padding: 0 14px 12px; }
.account-hint { font-size: 0.75rem; color: var(--text-tertiary); line-height: 1.6; margin-bottom: 6px; }
.account-ok { color: var(--accent, #356B57); }
.account-input { display: block; width: 100%; box-sizing: border-box; margin-top: 8px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--text-primary); font-size: 0.875rem; font-family: inherit; }
.account-input:focus { outline: 2px solid var(--accent, #356B57); outline-offset: 0; }
.account-actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
.account-btn { padding: 6px 14px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--text-primary); font-size: 0.8125rem; cursor: pointer; font-family: inherit; }
.account-btn:disabled { opacity: 0.55; cursor: default; }
.account-error { font-size: 0.75rem; color: #B3261E; margin-top: 8px; line-height: 1.6; }
.profile-head { display: flex; gap: 12px; align-items: center; margin: 4px 0 10px; min-width: 0; }
.avatar { width: 52px; height: 52px; flex: 0 0 52px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; color: #fff; }
.profile-head-text { min-width: 0; }
.profile-name { font-weight: 600; color: var(--text-primary); overflow-wrap: anywhere; }
.profile-sub { font-size: 0.75rem; color: var(--text-tertiary); overflow-wrap: anywhere; }
.badge { display: inline-block; margin-top: 4px; padding: 1px 8px; border-radius: 999px; background: var(--bg); border: 1px solid var(--border); font-size: 0.6875rem; color: var(--accent, #356B57); }
.section-title { margin-top: 16px; margin-bottom: 2px; font-size: 0.875rem; font-weight: 600; color: var(--text-primary); }
.field-label { display: block; margin-top: 10px; font-size: 0.75rem; color: var(--text-tertiary); }
.color-row { display: flex; gap: 8px; align-items: center; }
.color-input { width: 44px; height: 36px; margin-top: 8px; padding: 0; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); flex: 0 0 auto; }
.color-text { flex: 1; min-width: 0; }
.info-list { margin-top: 14px; border-top: 1px solid var(--border); }
.info-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 0.75rem; }
.info-row span { color: var(--text-tertiary); flex: 0 0 auto; }
.info-row strong { color: var(--text-primary); font-weight: 500; text-align: right; overflow-wrap: anywhere; min-width: 0; }
.logout-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 2px 0 8px; }
.logout-btn { border-color: var(--accent, #356B57); color: var(--accent, #356B57); font-weight: 600; }
.logout-hint { font-size: 0.75rem; color: var(--text-tertiary); line-height: 1.6; }
.danger-zone { margin-top: 18px; padding-top: 4px; border-top: 1px solid var(--border); }
.danger-title { color: #B3261E; }
.danger-btn { border-color: #B3261E; color: #B3261E; }
.link-row { align-items: center; }
.link-btn { border: none; background: transparent; padding: 4px 2px; color: var(--accent, #356B57); font-size: 0.75rem; cursor: pointer; font-family: inherit; text-decoration: underline; }
.link-btn:disabled { opacity: 0.55; }
</style>
