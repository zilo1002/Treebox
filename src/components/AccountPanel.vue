<template>
  <div class="account-panel">
    <button class="account-head" @click="open = !open">
      <span v-if="isLoggedIn">已登录（{{ authUser.email }}）· 云端已同步，本机保留兜底 {{ open ? '▴' : '▾' }}</span>
      <span v-else>登录 / 注册 · 同步到云端，换设备能拉回来 {{ open ? '▴' : '▾' }}</span>
    </button>
    <div v-if="open" class="account-body">
      <template v-if="isLoggedIn">
        <p class="account-hint">{{ props.note || $t('settings.accountLoggedInHint') }}</p>
        <p v-if="accountMsg" class="account-hint">{{ accountMsg }}</p>
        <p v-if="accountError" class="account-error">{{ accountError }}</p>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="manualSync">{{ $t('settings.syncFavorites') }}</button>
          <button class="account-btn" :disabled="accountBusy" @click="doLogout">{{ $t('settings.logout') }}</button>
        </div>
      </template>
      <template v-else>
        <p class="account-hint">{{ props.note || $t('settings.accountHint') }}</p>
        <input v-model.trim="accountEmail" type="email" class="account-input" :placeholder="$t('settings.emailPlaceholder')" autocomplete="username" />
        <input v-model="accountPassword" type="password" class="account-input" :placeholder="$t('settings.passwordPlaceholder')" autocomplete="current-password" @keyup.enter="doLogin" />
        <p v-if="accountError" class="account-error">{{ accountError }}</p>
        <div class="account-actions">
          <button class="account-btn" :disabled="accountBusy" @click="doLogin">{{ $t('settings.login') }}</button>
          <button class="account-btn" :disabled="accountBusy" @click="doRegister">{{ $t('settings.register') }}</button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAuthUser, registerAccount, loginAccount, logoutAccount } from '../lib/auth.js'
import { syncFavoritesMerge } from '../lib/favoritesSync.js'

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

function onAuthChanged() {
  authUser.value = getAuthUser()
  if (!authUser.value) {
    accountEmail.value = ''
    accountPassword.value = ''
    accountMsg.value = ''
  }
}
onMounted(() => window.addEventListener('banyanbaum-auth-changed', onAuthChanged))
onUnmounted(() => window.removeEventListener('banyanbaum-auth-changed', onAuthChanged))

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
    // 登录后把本机已有收藏和云端合并，写回两边；失败本机仍保留，不清登录态
    try {
      await syncFavoritesMerge()
    } catch { /* 本机收藏仍是兜底，提示照常显示 */ }
    accountMsg.value = t(kind === 'register' ? 'settings.registerSuccess' : 'settings.loginSuccess')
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
</script>

<style scoped>
.account-panel { margin: 0 0 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-raised); overflow: hidden; }
.account-head { width: 100%; padding: 10px 14px; border: none; background: transparent; color: var(--accent, #356B57); font-size: 0.875rem; font-weight: 600; cursor: pointer; text-align: left; font-family: inherit; line-height: 1.5; }
.account-body { padding: 0 14px 12px; }
.account-hint { font-size: 0.75rem; color: var(--text-tertiary); line-height: 1.6; margin-bottom: 6px; }
.account-input { display: block; width: 100%; box-sizing: border-box; margin-top: 8px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--text-primary); font-size: 0.875rem; font-family: inherit; }
.account-input:focus { outline: 2px solid var(--accent, #356B57); outline-offset: 0; }
.account-actions { display: flex; gap: 8px; margin-top: 10px; }
.account-btn { padding: 6px 14px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg); color: var(--text-primary); font-size: 0.8125rem; cursor: pointer; font-family: inherit; }
.account-btn:disabled { opacity: 0.55; cursor: default; }
.account-error { font-size: 0.75rem; color: #B3261E; margin-top: 8px; }
</style>
