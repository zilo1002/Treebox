<template>
  <div class="account-view">
    <AccountPanel v-model:open="panelOpen" :note="$t('settings.accountPageNote')" />
    <p class="version-footer">Banyanbaum v{{ appVersion }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import AccountPanel from '../components/AccountPanel.vue'
import pkg from '../../package.json'

const panelOpen = ref(true)
const appVersion = pkg.version
</script>

<style scoped>
.account-view { padding-bottom: 8px; }
.version-footer {
  text-align: center;
  font-size: 0.75rem;
  color: var(--text-tertiary);
  margin: 22px 0 6px;
  font-variant-numeric: tabular-nums;
}
</style>
