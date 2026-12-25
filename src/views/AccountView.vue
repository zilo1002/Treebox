<template>
  <div class="account-view">
    <AccountPanel v-model:open="panelOpen" :note="$t('settings.accountPageNote')" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import AccountPanel from '../components/AccountPanel.vue'

const panelOpen = ref(true)
</script>

<style scoped>
.account-view { padding-bottom: 8px; }
</style>
