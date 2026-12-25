<template>
  <div class="shelf-section">
    <div class="shelf-header">
      <span class="shelf-title">{{ title }}</span>
    </div>
    <div class="tool-grid" :class="gridClass">
      <ToolCard v-for="tool in tools" :key="tool.id" :tool="tool" :layout="layoutMode" />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAppStore } from '../stores/app'
import ToolCard from './ToolCard.vue'

const props = defineProps({
  title: String,
  tools: Array
})

const store = useAppStore()
const layoutMode = computed(() => {
  if (store.grid === 'list') return 'list'
  if (store.grid === '4x4') return 'grid4'
  return 'grid3'
})
const gridClass = computed(() => {
  if (store.grid === 'list') return 'grid-list'
  if (store.grid === '4x4') return 'grid-4'
  return 'grid-3'
})
</script>

<style scoped>
.shelf-section { margin-bottom: 24px; }
.shelf-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.shelf-title { display: inline-flex; align-items: center; gap: 8px; font-size: 0.9375rem; font-weight: 700; color: var(--text-primary); }
.shelf-title::before { content: ''; width: 4px; height: 16px; border-radius: 999px; background: linear-gradient(180deg, var(--accent), color-mix(in srgb, var(--accent) 45%, #C98A4B)); }

.tool-grid {
  display: grid;
  gap: 10px;
}
.tool-grid.grid-3 { grid-template-columns: repeat(3, 1fr); }
.tool-grid.grid-4 { grid-template-columns: repeat(4, 1fr); }
.tool-grid.grid-list { grid-template-columns: 1fr; }

@media (min-width: 640px) {
  .tool-grid.grid-3 { grid-template-columns: repeat(4, 1fr); }
  .tool-grid.grid-4 { grid-template-columns: repeat(5, 1fr); }
}
@media (min-width: 900px) {
  .tool-grid.grid-3 { grid-template-columns: repeat(5, 1fr); }
  .tool-grid.grid-4 { grid-template-columns: repeat(6, 1fr); }
}
</style>
