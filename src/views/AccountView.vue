<template>
  <div class="account-view">
    <AccountPanel v-model:open="panelOpen" note="登录注册是全站通用的同一个账号；云端已同步的收藏，换设备登录同一账号能拉回来。不登录照样能看资讯、用全部工具。" />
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
