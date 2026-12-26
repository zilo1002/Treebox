<template>
  <div class="habit-tool">
    <div class="add-row">
      <input v-model="newName" type="text" placeholder="新习惯，比如：早睡、运动、背单词" maxlength="20" @keyup.enter="addHabit">
      <button class="btn-primary" @click="addHabit">添加</button>
    </div>
    <div v-if="!habits.length" class="empty">还没有习惯，添加一个开始打卡吧</div>
    <div v-for="h in habits" :key="h.id" class="habit-card">
      <button class="check" :class="{ done: isToday(h) }" @click="toggleToday(h)">{{ isToday(h) ? '✓' : '' }}</button>
      <div class="info">
        <div class="name">{{ h.name }}</div>
        <div class="meta">连续 {{ streak(h) }} 天 · 累计 {{ h.days.length }} 天</div>
        <div class="week">
          <span v-for="d in last7" :key="d.key" class="dot" :class="{ on: h.days.includes(d.key), today: d.isToday }" :title="d.key"></span>
        </div>
      </div>
      <button class="del" @click="removeHabit(h.id)" title="删除">✕</button>
    </div>
    <p class="hint">最近 7 天打卡情况，点圆圈完成今日打卡，数据保存在本机。</p>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const KEY = 'banyanbaum-habits'
const newName = ref('')
const habits = ref(load())

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}
watch(habits, v => localStorage.setItem(KEY, JSON.stringify(v)), { deep: true })

function dayKey(date) {
  const d = new Date(date)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}
const todayKey = dayKey(new Date())
const last7 = computed(() => {
  const out = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i)
    out.push({ key: dayKey(d), isToday: i === 0 })
  }
  return out
})

function addHabit() {
  const name = newName.value.trim()
  if (!name) return
  habits.value.push({ id: Date.now() + Math.random(), name, days: [] })
  newName.value = ''
}
function removeHabit(id) {
  habits.value = habits.value.filter(h => h.id !== id)
}
function isToday(h) { return h.days.includes(todayKey) }
function toggleToday(h) {
  if (isToday(h)) h.days = h.days.filter(d => d !== todayKey)
  else h.days.push(todayKey)
}
function streak(h) {
  let n = 0
  const d = new Date()
  if (!h.days.includes(dayKey(d))) d.setDate(d.getDate() - 1)
  while (h.days.includes(dayKey(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}
</script>

<style scoped>
.add-row { display: flex; gap: 10px; margin-bottom: 16px; }
.add-row input {
  flex: 1; min-width: 0; padding: 10px 12px; border-radius: 10px;
  border: 1px solid var(--border); background: var(--bg-muted);
  color: var(--text-primary); font-size: 0.875rem; outline: none;
}
.btn-primary {
  padding: 10px 18px; border-radius: 10px; border: none; cursor: pointer;
  background: var(--accent); color: #fff; font-size: 0.875rem; font-weight: 600;
}
.empty { text-align: center; color: var(--text-secondary); font-size: 0.875rem; padding: 28px 0; }
.habit-card {
  display: flex; align-items: center; gap: 12px; padding: 14px;
  border: 1px solid var(--border); border-radius: 14px; margin-bottom: 10px;
  background: var(--bg-card, var(--bg-muted));
}
.check {
  width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0; cursor: pointer;
  border: 2px solid var(--accent); background: transparent; color: #fff;
  font-size: 1.125rem; font-weight: 700; transition: background .2s;
}
.check.done { background: var(--accent); }
.info { flex: 1; min-width: 0; }
.name { font-size: 0.9375rem; font-weight: 600; color: var(--text-primary); }
.meta { font-size: 0.75rem; color: var(--text-secondary); margin: 2px 0 6px; }
.week { display: flex; gap: 5px; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--border); }
.dot.on { background: var(--accent); }
.dot.today { box-shadow: 0 0 0 2px var(--bg-muted), 0 0 0 3.5px var(--accent); }
.del {
  border: none; background: transparent; color: var(--text-secondary);
  cursor: pointer; font-size: 0.875rem; padding: 6px; flex-shrink: 0;
}
.hint { font-size: 0.75rem; color: var(--text-secondary); text-align: center; margin-top: 14px; }
</style>
