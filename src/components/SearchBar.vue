<template>
  <Transition name="fade">
    <div v-if="showSearch" class="search-bar">
      <span class="search-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></span>
      <input v-model="query" type="text" placeholder="搜索工具..." ref="inputRef" @input="onSearch">
      <button class="icon-btn" @click="close">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M18.3 5.7a1 1 0 00-1.4 0L12 10.6 7.1 5.7a1 1 0 00-1.4 1.4L10.6 12l-4.9 4.9a1 1 0 001.4 1.4L12 13.4l4.9 4.9a1 1 0 001.4-1.4L13.4 12l4.9-4.9a1 1 0 000-1.4z" fill="currentColor"/></svg>
      </button>
    </div>
  </Transition>
</template>

<script setup>
import { ref, watch, nextTick, inject } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'

const showSearch = inject('showSearch')
const router = useRouter()
const store = useAppStore()
const query = ref('')
const inputRef = ref(null)

watch(showSearch, async (v) => {
  if (v) {
    await nextTick()
    inputRef.value?.focus()
  } else {
    query.value = ''
  }
})

function onSearch() {
  const q = query.value.trim().toLowerCase()
  if (!q) return
  const results = store.allTools.filter(t =>
    t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q)
  )
  if (results.length === 1) {
    router.push(`/tool/${results[0].id}`)
    showSearch.value = false
    query.value = ''
  }
}

function close() {
  showSearch.value = false
}
</script>

<style scoped>
.search-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 10px 14px 2px;
  padding: 4px 6px 4px 14px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--menu-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  box-shadow: 0 10px 24px -18px var(--shadow);
  flex-shrink: 0;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.search-bar:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft, rgba(53,107,87,0.14)); }
.search-icon { display: flex; color: var(--text-tertiary); flex: none; }
.search-bar input {
  flex: 1;
  min-width: 0;
  padding: 8px 6px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 0.875rem;
  outline: none;
}
.search-bar .icon-btn { width: 34px; height: 34px; border-radius: 50%; border: none; background: transparent; color: var(--text-secondary); cursor: pointer; display: flex; align-items: center; justify-content: center; flex: none; }
.search-bar .icon-btn:hover { background: var(--accent-soft, var(--bg-muted)); color: var(--accent); }
.search-bar input::placeholder { color: var(--text-tertiary); }
</style>
