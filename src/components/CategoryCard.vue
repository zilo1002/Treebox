<template>
  <div class="cat-card" :class="layoutClass" @click="$router.push(`/cat/${cat.id}`)" :style="cardStyle" role="button" tabindex="0" @keyup.enter="$router.push(`/cat/${cat.id}`)">
    <div class="cat-top">
      <div class="cat-icon">{{ cat.icon }}</div>
      <span class="cat-arrow" aria-hidden="true">›</span>
    </div>
    <div class="cat-name">{{ cat.name }}</div>
    <div class="cat-count">{{ $t('home.toolCount', { count: cat.tools.length }) }}</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({ cat: Object, layout: { type: String, default: 'nav2' } })
const layoutClass = computed(() => 'cat-card--' + props.layout)
const cardStyle = computed(() => ({ '--cat-color': props.cat.color || 'var(--accent)' }))
</script>

<style scoped>
.cat-card {
  --cat-color: var(--accent);
  padding: 16px;
  border-radius: calc(var(--radius) + 4px);
  background: linear-gradient(150deg, color-mix(in srgb, var(--cat-color) 10%, var(--card-bg)) 0%, var(--card-bg) 58%);
  border: 1px solid color-mix(in srgb, var(--cat-color) 22%, var(--border));
  cursor: pointer;
  box-shadow: 0 1px 2px var(--shadow), 0 12px 24px -18px var(--shadow);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.cat-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 2px 4px var(--shadow), 0 18px 30px -18px var(--shadow);
  border-color: color-mix(in srgb, var(--cat-color) 48%, var(--border));
}
.cat-card:active { transform: scale(0.98); }
.cat-top { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 12px; }
.cat-icon {
  width: 48px; height: 48px;
  border-radius: 16px;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.5rem;
  background: color-mix(in srgb, var(--cat-color) 16%, var(--card-bg));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cat-color) 14%, transparent);
}
.cat-arrow { color: color-mix(in srgb, var(--cat-color) 72%, var(--text-tertiary)); font-size: 1.25rem; line-height: 1; padding-top: 2px; transition: transform 0.18s ease; }
.cat-card:hover .cat-arrow { transform: translateX(2px); }
.cat-name { font-size: 0.9375rem; font-weight: 700; color: var(--text-primary); letter-spacing: 0.01em; }
.cat-count {
  display: inline-block;
  margin-top: 7px;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--cat-color) 12%, transparent);
  color: color-mix(in srgb, var(--cat-color) 78%, var(--text-secondary));
  font-size: 0.6875rem;
  font-weight: 600;
}

/* 列表：一整行 */
.cat-card--list { display: flex; align-items: center; gap: 13px; padding: 13px 15px; }
.cat-card--list .cat-top { margin-bottom: 0; }
.cat-card--list .cat-icon { width: 42px; height: 42px; border-radius: 14px; font-size: 1.25rem; }
.cat-card--list .cat-arrow { display: none; }
.cat-card--list .cat-count { margin: 0 0 0 auto; }

/* 导航 3×3：小图标砖 */
.cat-card--nav3 { padding: 12px 6px 10px; text-align: center; }
.cat-card--nav3 .cat-top { justify-content: center; margin-bottom: 7px; }
.cat-card--nav3 .cat-icon { width: 42px; height: 42px; border-radius: 14px; font-size: 1.25rem; }
.cat-card--nav3 .cat-arrow { display: none; }
.cat-card--nav3 .cat-name { font-size: 0.75rem; }
.cat-card--nav3 .cat-count { display: none; }
</style>
