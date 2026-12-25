<template>
  <div class="tool-card" :class="layoutClass" @click="$router.push(`/tool/${tool.id}`)">
    <div class="t-icon">{{ tool.icon }}</div>
    <div class="t-info">
      <div class="t-name">{{ tool.name }}</div>
      <div class="t-desc">{{ tool.desc }}</div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({ tool: Object, list: Boolean, layout: { type: String, default: 'grid3' } })
const layoutClass = computed(() => 'tool-card--' + props.layout)
</script>

<style scoped>
.tool-card {
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px 8px 12px;
  text-align: center;
  cursor: pointer;
  box-shadow: 0 1px 2px var(--shadow), 0 10px 22px -16px var(--shadow);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 90px;
}
.tool-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 2px 4px var(--shadow), 0 16px 28px -18px var(--shadow);
  border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
}
.tool-card:active { transform: scale(0.97); }
.t-icon {
  width: 46px; height: 46px;
  border-radius: 15px;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.375rem;
  margin-bottom: 8px;
  background: var(--accent-soft, rgba(53,107,87,0.14));
}
.t-name { font-size: 0.8125rem; font-weight: 600; color: var(--text-primary); line-height: 1.35; }
.t-desc { font-size: 0.6875rem; color: var(--text-tertiary); margin-top: 3px; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

/* 列表：一整行，图标在左，名字和说明在右，没有左边色条 */
.tool-card--list {
  flex-direction: row;
  text-align: left;
  padding: 10px 14px;
  min-height: auto;
  gap: 12px;
  justify-content: flex-start;
  box-shadow: 0 1px 4px var(--shadow);
}
.tool-card--list .t-icon { margin-bottom: 0; width: 42px; height: 42px; border-radius: 14px; font-size: 1.25rem; flex: none; }
.tool-card--list .t-info { flex: 1; }

/* 3×3 小图标：一排三个，只留图标和名字 */
.tool-card--grid3 { min-height: 82px; padding: 10px 4px 8px; }
.tool-card--grid3 .t-icon { width: 40px; height: 40px; border-radius: 13px; font-size: 1.125rem; margin-bottom: 6px; }
.tool-card--grid3 .t-name { font-size: 0.75rem; }
.tool-card--grid3 .t-desc { display: none; }

/* 4×4 小图标：一排四个，比 3×3 再小一圈 */
.tool-card--grid4 { min-height: 72px; padding: 8px 2px 7px; }
.tool-card--grid4 .t-icon { width: 34px; height: 34px; border-radius: 11px; font-size: 1rem; margin-bottom: 5px; }
.tool-card--grid4 .t-name { font-size: 0.6875rem; }
.tool-card--grid4 .t-desc { display: none; }
</style>
