<template>
  <div class="account-panel">
    <button class="account-head" @click="open = !open">
      <span v-if="isLoggedIn">{{ headLabel }} {{ open ? '▴' : '▾' }}</span>
      <span v-else>登录 / 注册 · 同步到云端，换设备能拉回来 {{ open ? '▴' : '▾' }}</span>
    </button>
    <div v-if="open" class="account-body">
      <p v-if="accountBusy" class="account-hint">{{ $t('settings.accountBusyHint') }}</p>
      <template v-if="isLoggedIn && mode !== 'reset'">
        <section class="profile-hero" :style="heroStyle">
          <div class="avatar" :style="{ background: avatarBg }"><img v-if="profileForm.avatarUrl" :src="profileForm.avatarUrl" alt="" class="avatar-img" /><span v-else>{{ avatarText }}</span></div>
          <div class="profile-head-text">
            <div class="profile-name">{{ profileForm.displayName || authUser.email }}</div>
            <div class="profile-sub">{{ authUser.email }}</div>
            <div class="badge-row">
              <span class="badge">{{ authUser.emailVerified === false ? $t('settings.unverified') : '✓ ' + $t('settings.verified') }}</span>
              <span class="badge badge-soft">{{ memberLabel }}</span>
            </div>
          </div>
          <div class="hero-stats">
            <div class="hero-stat"><strong>{{ cloudFavCount }}</strong><span>{{ $t('settings.cloudStat') }}</span></div>
            <div class="hero-stat"><strong>{{ localFavCount }}</strong><span>{{ $t('settings.localStat') }}</span></div>
            <div class="hero-stat"><strong>{{ favoritesUpdatedAt ? fmtDateShort(favoritesUpdatedAt) : '—' }}</strong><span>{{ $t('settings.lastSyncedLabel') }}</span></div>
          </div>
        </section>

        <div class="logout-row">
          <button class="account-btn logout-btn" :disabled="accountBusy" @click="doLogout">{{ $t('settings.logout') }}</button>
          <span class="logout-hint">{{ $t('settings.logoutHint') }}</span>
        </div>
        <p class="account-hint">{{ props.note || $t('settings.accountLoggedInHint') }}</p>
        <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>

        <div class="shortcut-grid">
          <button class="shortcut" @click="go('/fav')"><span class="shortcut-icon">⭐</span><span>{{ $t('settings.shortcutFavorites') }}</span></button>
          <button class="shortcut" @click="go('/all')"><span class="shortcut-icon">🧰</span><span>{{ $t('settings.shortcutAll') }}</span></button>
          <button class="shortcut" @click="go('/cat/dailynews')"><span class="shortcut-icon">🗞️</span><span>{{ $t('settings.shortcutNews') }}</span></button>
        </div>
        <section class="account-card account-info">
          <div class="section-title">{{ $t('settings.accountInfo') }}</div>
          <div class="menu-list">
            <button class="menu-row" @click="toggleSection('profile')">
              <span class="menu-icon">👤</span>
              <span class="menu-label">{{ $t('settings.profileTitle') }}</span>
              <span class="menu-meta">{{ $t('settings.profileComplete', { percent: profileCompletion }) }}</span>
              <span class="menu-chevron" :class="{ open: openSection === 'profile' }">›</span>
            </button>
            <div v-if="openSection === 'profile'" class="menu-panel">
            <div class="complete-track"><div class="complete-fill" :style="{ width: profileCompletion + '%' }"></div></div>

            <label class="field-label">{{ $t('settings.displayName') }}</label>
            <input v-model.trim="profileForm.displayName" class="account-input" :placeholder="$t('settings.displayNamePlaceholder')" maxlength="30" @focus="profileEditing = true" @input="profileEditing = true" @blur="profileEditing = profileDirty" />
            <label class="field-label">{{ $t('settings.quickAvatar') }}</label>
            <div class="choice-row">
              <button v-for="emoji in avatarChoices" :key="emoji" class="emoji-choice" :class="{ active: profileForm.avatarEmoji === emoji }" @click="profileForm.avatarEmoji = emoji; profileForm.avatarUrl = ''; profileEditing = true">{{ emoji }}</button>
            </div>
            <label class="field-label">{{ $t('settings.avatarEmoji') }}</label>
            <input v-model.trim="profileForm.avatarEmoji" class="account-input" :placeholder="$t('settings.avatarEmojiPlaceholder')" @focus="profileEditing = true" @input="profileEditing = true" @blur="profileEditing = profileDirty" />
            <div class="account-actions upload-row">
              <button class="account-btn" :disabled="accountBusy" @click="avatarInput?.click()">{{ $t('settings.uploadAvatar') }}</button>
              <button v-if="profileForm.avatarUrl" class="account-btn" :disabled="accountBusy" @click="removeAvatar">{{ $t('settings.removeAvatar') }}</button>
              <input ref="avatarInput" type="file" accept="image/*" class="hidden-file" @change="onAvatarFile" />
            </div>
            <p class="account-hint">{{ $t('settings.avatarUploadHint') }}</p>
            <label class="field-label">{{ $t('settings.avatarColor') }}</label>
            <div class="choice-row">
              <button v-for="color in colorChoices" :key="color" class="color-choice" :class="{ active: profileForm.avatarColor === color }" :style="{ background: color }" :aria-label="color" @click="profileForm.avatarColor = color; profileEditing = true"></button>
              <input v-model="profileForm.avatarColor" type="color" class="color-input" :aria-label="$t('settings.avatarColor')" @input="profileEditing = true" />
            </div>
            <div class="account-actions">
              <button class="account-btn primary-btn" :disabled="accountBusy || !profileDirty" @click="saveProfile">{{ $t('settings.saveProfile') }}</button>
              <span class="save-state">{{ profileDirty ? $t('settings.profileUnsaved') : $t('settings.noChanges') }}</span>
            </div>

            <div class="info-list">
              <div class="info-row"><span>{{ $t('settings.emailLabel') }}</span><strong>{{ authUser.email }}</strong></div>
              <div class="info-row"><span>{{ $t('settings.registeredAt') }}</span><strong>{{ fmtDate(authUser.createdAt) }}</strong></div>
            </div>
            </div>

            <button class="menu-row" @click="toggleSection('sync')">
              <span class="menu-icon">☁️</span>
              <span class="menu-label">{{ $t('settings.syncFavorites') }}</span>
              <span class="menu-meta">{{ favoritesUpdatedAt ? fmtDateShort(favoritesUpdatedAt) : $t('settings.neverSynced') }}</span>
              <span class="menu-chevron" :class="{ open: openSection === 'sync' }">›</span>
            </button>
            <div v-if="openSection === 'sync'" class="menu-panel">
              <p class="account-hint">{{ $t('settings.syncPanelHint') }}</p>
              <p class="account-hint">{{ $t('settings.lastSyncedLabel') }}：{{ favoritesUpdatedAt ? fmtDate(favoritesUpdatedAt) : $t('settings.neverSynced') }}</p>
              <div class="account-actions">
                <button class="account-btn primary-btn" :disabled="accountBusy" @click="manualSync">{{ $t('settings.syncFavorites') }}</button>
              </div>
            </div>

            <button class="menu-row" @click="toggleSection('password')">
              <span class="menu-icon">🔐</span>
              <span class="menu-label">{{ $t('settings.changePassword') }}</span>
              <span class="menu-chevron" :class="{ open: openSection === 'password' }">›</span>
            </button>
            <div v-if="openSection === 'password'" class="menu-panel">
              <input v-model="changeForm.current" type="password" class="account-input" :placeholder="$t('settings.currentPasswordPlaceholder')" autocomplete="current-password" />
              <input v-model="changeForm.next" type="password" class="account-input" :placeholder="$t('settings.newPasswordPlaceholder')" autocomplete="new-password" />
              <input v-model="changeForm.confirm" type="password" class="account-input" :placeholder="$t('settings.confirmPasswordPlaceholder')" autocomplete="new-password" @keyup.enter="doChangePassword" />
              <div class="account-actions">
                <button class="account-btn" :disabled="accountBusy" @click="doChangePassword">{{ $t('settings.changePasswordBtn') }}</button>
              </div>
            </div>

            <button class="menu-row" @click="toggleSection('delete')">
              <span class="menu-icon">🗑️</span>
              <span class="menu-label danger-title">{{ $t('settings.deleteAccount') }}</span>
              <span class="menu-chevron" :class="{ open: openSection === 'delete' }">›</span>
            </button>
            <div v-if="openSection === 'delete'" class="menu-panel">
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
          </div>
        </section>
      </template>

      <template v-else-if="mode === 'forgot'">
        <section class="account-card">
          <div class="section-title">{{ $t('settings.forgotPassword') }}</div>
          <p class="account-hint">{{ $t('settings.forgotPasswordHint') }}</p>
          <input v-model.trim="accountEmail" type="email" class="account-input" :placeholder="$t('settings.emailPlaceholder')" autocomplete="username" @keyup.enter="doForgot" />
          <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
          <p v-if="accountError" class="account-error">{{ accountError }}</p>
          <div class="account-actions">
            <button class="account-btn primary-btn" :disabled="accountBusy" @click="doForgot">{{ $t('settings.sendResetEmail') }}</button>
            <button class="account-btn" :disabled="accountBusy" @click="mode = 'login'">{{ $t('settings.backToLogin') }}</button>
          </div>
        </section>
      </template>

      <template v-else-if="mode === 'reset'">
        <section class="account-card">
          <div class="section-title">{{ $t('settings.resetPasswordBtn') }}</div>
          <p class="account-hint">{{ $t('settings.resetPasswordHint') }}</p>
          <input v-model="resetForm.next" type="password" class="account-input" :placeholder="$t('settings.newPasswordPlaceholder')" autocomplete="new-password" />
          <input v-model="resetForm.confirm" type="password" class="account-input" :placeholder="$t('settings.confirmPasswordPlaceholder')" autocomplete="new-password" @keyup.enter="doReset" />
          <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
          <p v-if="accountError" class="account-error">{{ accountError }}</p>
          <div class="account-actions">
            <button class="account-btn primary-btn" :disabled="accountBusy" @click="doReset">{{ $t('settings.resetPasswordBtn') }}</button>
            <button class="account-btn" :disabled="accountBusy" @click="mode = 'login'">{{ $t('settings.backToLogin') }}</button>
          </div>
        </section>
      </template>

      <template v-else>
        <section class="welcome-hero">
          <div class="welcome-mark">🌳</div>
          <div class="welcome-title">{{ $t('settings.welcomeTitle') }}</div>
          <p class="welcome-sub">{{ props.note || $t('settings.welcomeSub') }}</p>
        </section>
        <div class="auth-tabs" role="tablist">
          <button role="tab" :class="{ active: mode === 'login' }" @click="mode = 'login'">{{ $t('settings.login') }}</button>
          <button role="tab" :class="{ active: mode === 'register' }" @click="mode = 'register'">{{ $t('settings.register') }}</button>
        </div>
        <input v-model.trim="accountEmail" type="email" class="account-input" :placeholder="$t('settings.emailPlaceholder')" autocomplete="username" />
        <input v-model="accountPassword" type="password" class="account-input" :placeholder="$t('settings.passwordPlaceholder')" :autocomplete="mode === 'register' ? 'new-password' : 'current-password'" @keyup.enter="submitCurrent" />
        <p v-if="accountMsg" class="account-hint account-ok">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>
        <div class="account-actions">
          <button class="account-btn primary-btn auth-submit" :disabled="accountBusy" @click="submitCurrent">{{ mode === 'register' ? $t('settings.register') : $t('settings.login') }}</button>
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
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  getAuthUser, initializeAuth, isPasswordRecoveryPending, registerAccount, loginAccount, logoutAccount, clearAuthSession,
  resendVerification, forgotPassword, resetPassword,
  fetchProfile, updateProfile, changePassword, deleteAccount,
} from '../lib/auth.js'
import { authCallbackType, authCallbackHadCode } from '../lib/supabase.js'
import { syncFavoritesMerge, readLocalFavorites } from '../lib/favoritesSync.js'

const { t } = useI18n()
const router = useRouter()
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
const profileForm = ref({ displayName: '', avatarEmoji: '', avatarColor: '#356B57', avatarUrl: '' })
const openSection = ref('')
const avatarInput = ref(null)
function toggleSection(name) { openSection.value = openSection.value === name ? '' : name }
const profileEditing = ref(false)
const profileDirty = computed(() => {
  const u = authUser.value
  if (!u) return false
  return profileForm.value.displayName !== (u.displayName || '')
    || profileForm.value.avatarEmoji !== (u.avatarEmoji || '')
    || (profileForm.value.avatarColor || '#356B57') !== (u.avatarColor || '#356B57')
    || (profileForm.value.avatarUrl || '') !== (u.avatarUrl || '')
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
const avatarBg = computed(() => {
  const color = profileForm.value.avatarColor || authUser.value?.avatarColor || ''
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#356B57'
})
const heroStyle = computed(() => ({
  background: `linear-gradient(145deg, color-mix(in srgb, ${avatarBg.value} 18%, var(--card-bg, #FAFBF7)) 0%, var(--card-bg, #FAFBF7) 62%)`,
}))
const avatarChoices = ['🌿', '🍃', '🌳', '🦊', '🐱', '🌙', '⭐', '🍊', '🐳', '🎧']
const colorChoices = ['#356B57', '#6B8F71', '#C98A4B', '#C1664A', '#5A7D8A', '#8A739E', '#B4652A', '#25352A']
const memberLabel = computed(() => {
  const created = authUser.value?.createdAt ? new Date(authUser.value.createdAt).getTime() : NaN
  if (!Number.isFinite(created)) return t('settings.memberToday')
  const days = Math.floor((Date.now() - created) / 86400000) + 1
  return days <= 1 ? t('settings.memberToday') : t('settings.memberDays', { days })
})
const profileCompletion = computed(() => {
  let score = 0
  if (authUser.value?.emailVerified !== false) score += 40
  if (profileForm.value.displayName) score += 30
  if (profileForm.value.avatarEmoji || profileForm.value.avatarUrl) score += 30
  return score
})
function go(path) { router.push(path) }

function fmtDateShort(v) {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })
}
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
    avatarUrl: u.avatarUrl || '',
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
        mode.value = 'login'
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
function submitCurrent() { submitAuth(mode.value === 'register' ? 'register' : 'login') }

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

function removeAvatar() {
  profileForm.value.avatarUrl = ''
  profileEditing.value = true
}
async function onAvatarFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  accountError.value = ''
  try {
    if (!file.type.startsWith('image/')) throw new Error('not image')
    const bitmap = await createImageBitmap(file)
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size; canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = avatarBg.value
    ctx.fillRect(0, 0, size, size)
    const side = Math.min(bitmap.width, bitmap.height)
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
    bitmap.close?.()
    profileForm.value.avatarUrl = canvas.toDataURL('image/jpeg', 0.85)
    profileEditing.value = true
  } catch {
    accountError.value = t('settings.avatarUploadFailed')
  }
}
async function saveProfile() {
  accountBusy.value = true; accountMsg.value = ''; accountError.value = ''
  try {
    const u = await updateProfile({
      displayName: profileForm.value.displayName,
      avatarEmoji: profileForm.value.avatarEmoji,
      avatarColor: profileForm.value.avatarColor,
      avatarUrl: profileForm.value.avatarUrl,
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
.account-panel { margin: 0 0 12px; }
.account-head { width: 100%; padding: 10px 14px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg, var(--bg-raised)); color: var(--accent, #356B57); font-size: 0.875rem; font-weight: 600; cursor: pointer; text-align: left; font-family: inherit; line-height: 1.5; box-shadow: 0 1px 2px var(--shadow); }
.account-body { padding: 12px 0 4px; }
.account-hint { font-size: 0.75rem; color: var(--text-tertiary); line-height: 1.6; margin: 8px 2px 6px; }
.account-ok { color: var(--accent, #356B57); }
.account-error { font-size: 0.75rem; color: #B3261E; margin: 8px 2px 0; line-height: 1.6; }
.account-input { display: block; width: 100%; box-sizing: border-box; margin-top: 8px; padding: 10px 14px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--text-primary); font-size: 0.875rem; font-family: inherit; transition: border-color 0.15s, box-shadow 0.15s; }
.account-input:focus { outline: none; border-color: var(--accent, #356B57); box-shadow: 0 0 0 3px var(--accent-soft, rgba(53,107,87,0.14)); }
.account-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; align-items: center; }
.account-btn { padding: 8px 16px; border: 1px solid var(--border); border-radius: 999px; background: var(--card-bg, var(--bg-raised)); color: var(--text-primary); font-size: 0.8125rem; font-weight: 500; cursor: pointer; font-family: inherit; transition: transform 0.12s, border-color 0.15s, box-shadow 0.15s, opacity 0.15s; }
.account-btn:hover:not(:disabled) { border-color: var(--accent, #356B57); box-shadow: 0 4px 14px -8px var(--shadow); }
.account-btn:active:not(:disabled) { transform: scale(0.97); }
.account-btn:disabled { opacity: 0.5; cursor: default; }
.primary-btn { background: var(--accent, #356B57); border-color: var(--accent, #356B57); color: #FAFBF7; }
.primary-btn:hover:not(:disabled) { border-color: var(--accent, #356B57); box-shadow: 0 8px 18px -10px var(--accent, #356B57); }
.auth-submit { flex: 1; padding: 11px 16px; font-size: 0.9375rem; }

/* 个人主页头图 */
.profile-hero { position: relative; overflow: hidden; border: 1px solid var(--border); border-radius: calc(var(--radius) + 6px); padding: 20px 18px 16px; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; box-shadow: 0 12px 28px -18px var(--shadow); }
.profile-hero::after { content: ''; position: absolute; width: 190px; height: 190px; right: -70px; top: -95px; border-radius: 50%; background: color-mix(in srgb, var(--accent) 16%, transparent); pointer-events: none; }
.avatar-img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block; }
.hidden-file { display: none; }
.upload-row { margin-top: 12px; }
.menu-list { margin-top: 10px; border-top: 1px solid var(--border); }
.menu-row { width: 100%; display: flex; align-items: center; gap: 11px; padding: 13px 2px; border: none; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-primary); font-size: 0.875rem; font-weight: 500; cursor: pointer; font-family: inherit; text-align: left; }
.menu-row:active { opacity: 0.75; }
.menu-icon { width: 34px; height: 34px; flex: none; border-radius: 11px; display: flex; align-items: center; justify-content: center; font-size: 1rem; background: var(--accent-soft, rgba(53,107,87,0.14)); }
.menu-label { flex: 1; min-width: 0; }
.menu-meta { font-size: 0.6875rem; color: var(--text-tertiary); flex: none; }
.menu-chevron { color: var(--text-tertiary); font-size: 1.125rem; line-height: 1; flex: none; transition: transform 0.18s ease; }
.menu-chevron.open { transform: rotate(90deg); }
.menu-panel { padding: 4px 2px 16px; border-bottom: 1px solid var(--border); }
.avatar { position: relative; overflow: hidden; z-index: 1; width: 64px; height: 64px; flex: 0 0 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.75rem; color: #fff; border: 3px solid color-mix(in srgb, var(--card-bg, #FAFBF7) 85%, transparent); box-shadow: 0 8px 18px -8px rgba(0,0,0,0.35); }
.profile-head-text { position: relative; z-index: 1; min-width: 0; flex: 1; }
.profile-name { font-size: 1.125rem; font-weight: 700; color: var(--text-primary); overflow-wrap: anywhere; letter-spacing: 0.01em; }
.profile-sub { font-size: 0.75rem; color: var(--text-tertiary); overflow-wrap: anywhere; margin-top: 2px; }
.badge-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.badge { padding: 2px 9px; border-radius: 999px; background: var(--accent-soft, rgba(53,107,87,0.14)); color: var(--accent, #356B57); font-size: 0.6875rem; font-weight: 600; }
.badge-soft { background: color-mix(in srgb, var(--bg-strong) 55%, transparent); color: var(--text-secondary); }
.hero-stats { position: relative; z-index: 1; flex: 1 1 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 4px; }
.hero-stat { background: color-mix(in srgb, var(--card-bg, #FAFBF7) 72%, transparent); border: 1px solid color-mix(in srgb, var(--border) 75%, transparent); border-radius: var(--radius); padding: 10px 6px; text-align: center; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.hero-stat strong { display: block; font-size: 1rem; color: var(--text-primary); overflow-wrap: anywhere; }
.hero-stat span { display: block; margin-top: 2px; font-size: 0.6875rem; color: var(--text-tertiary); }

/* 快捷入口 */
.shortcut-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; }
.shortcut { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 14px 6px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg, var(--bg-raised)); color: var(--text-primary); font-size: 0.8125rem; font-weight: 500; cursor: pointer; font-family: inherit; box-shadow: 0 1px 2px var(--shadow); transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s; }
.shortcut:hover { transform: translateY(-2px); border-color: var(--accent, #356B57); box-shadow: 0 8px 18px -12px var(--shadow); }
.shortcut:active { transform: scale(0.97); }
.shortcut-icon { width: 40px; height: 40px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; background: var(--accent-soft, rgba(53,107,87,0.14)); }

/* 分区卡片 */
.account-card { margin-top: 14px; padding: 16px; border: 1px solid var(--border); border-radius: calc(var(--radius) + 4px); background: var(--card-bg, var(--bg-raised)); box-shadow: 0 1px 2px var(--shadow), 0 10px 24px -18px var(--shadow); }
.section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.section-title { font-size: 0.9375rem; font-weight: 700; color: var(--text-primary); }
.complete-label { font-size: 0.6875rem; color: var(--text-tertiary); flex: none; }
.complete-track { height: 6px; margin-top: 10px; border-radius: 999px; background: var(--bg-muted); overflow: hidden; }
.complete-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--accent, #356B57), color-mix(in srgb, var(--accent, #356B57) 55%, #C98A4B)); transition: width 0.35s ease; }
.field-label { display: block; margin-top: 14px; font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); }
.choice-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.emoji-choice { width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--border); background: var(--bg); font-size: 1.125rem; cursor: pointer; transition: transform 0.12s, border-color 0.15s, background 0.15s; }
.emoji-choice:hover { transform: translateY(-1px); }
.emoji-choice.active { border-color: var(--accent, #356B57); background: var(--accent-soft, rgba(53,107,87,0.14)); box-shadow: 0 0 0 2px var(--accent-soft, rgba(53,107,87,0.14)); }
.color-choice { width: 30px; height: 30px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0; transition: transform 0.12s, box-shadow 0.15s; }
.color-choice:hover { transform: scale(1.1); }
.color-choice.active { box-shadow: 0 0 0 2px var(--card-bg, #FAFBF7), 0 0 0 4px var(--accent, #356B57); }
.color-input { width: 38px; height: 38px; padding: 0; border: 1px solid var(--border); border-radius: 50%; background: var(--bg); cursor: pointer; }
.save-state { font-size: 0.6875rem; color: var(--text-tertiary); }
.info-list { margin-top: 16px; border-top: 1px solid var(--border); }
.info-row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--border); font-size: 0.75rem; }
.info-row:last-child { border-bottom: none; padding-bottom: 0; }
.info-row span { color: var(--text-tertiary); flex: 0 0 auto; }
.info-row strong { color: var(--text-primary); font-weight: 500; text-align: right; overflow-wrap: anywhere; min-width: 0; }
.logout-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 12px 2px 4px; }
.logout-btn { border-color: var(--accent, #356B57); color: var(--accent, #356B57); font-weight: 600; }
.logout-hint { font-size: 0.75rem; color: var(--text-tertiary); line-height: 1.6; }
.danger-zone { border-color: color-mix(in srgb, #B3261E 28%, var(--border)); }
.danger-title { color: #B3261E; }
.danger-btn { border-color: #B3261E; color: #B3261E; background: transparent; }
.danger-btn:hover:not(:disabled) { border-color: #B3261E; background: rgba(179,38,30,0.06); }

/* 未登录欢迎区 + 登录/注册切换 */
.welcome-hero { text-align: center; padding: 22px 18px 18px; border: 1px solid var(--border); border-radius: calc(var(--radius) + 6px); background: radial-gradient(320px 190px at 50% -40%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%), var(--card-bg, var(--bg-raised)); box-shadow: 0 12px 28px -18px var(--shadow); }
.welcome-mark { width: 58px; height: 58px; margin: 0 auto 10px; border-radius: 20px; display: flex; align-items: center; justify-content: center; font-size: 1.75rem; background: var(--accent-soft, rgba(53,107,87,0.14)); }
.welcome-title { font-size: 1.125rem; font-weight: 700; color: var(--text-primary); }
.welcome-sub { margin-top: 6px; font-size: 0.75rem; line-height: 1.7; color: var(--text-tertiary); }
.auth-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 14px; padding: 4px; border-radius: 999px; background: var(--bg-muted); border: 1px solid var(--border); }
.auth-tabs button { padding: 8px 0; border: none; border-radius: 999px; background: transparent; color: var(--text-secondary); font-size: 0.875rem; font-weight: 600; cursor: pointer; font-family: inherit; transition: background 0.15s, color 0.15s, box-shadow 0.15s; }
.auth-tabs button.active { background: var(--card-bg, var(--bg-raised)); color: var(--accent, #356B57); box-shadow: 0 2px 8px -4px var(--shadow); }
.link-row { align-items: center; justify-content: space-between; }
.link-btn { border: none; background: transparent; padding: 4px 2px; color: var(--accent, #356B57); font-size: 0.75rem; cursor: pointer; font-family: inherit; text-decoration: underline; text-underline-offset: 3px; }
.link-btn:disabled { opacity: 0.55; }
</style>
