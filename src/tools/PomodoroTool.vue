<template>
  <div class="pomo-tool">
    <div class="phases">
      <button v-for="p in phases" :key="p.id" class="chip" :class="{ active: phase === p.id }" @click="setPhase(p.id)">{{ p.name }} {{ p.min }} 分</button>
    </div>
    <div class="ring-wrap">
      <svg viewBox="0 0 200 200" class="ring">
        <circle cx="100" cy="100" r="88" class="track" />
        <circle cx="100" cy="100" r="88" class="bar" :stroke-dasharray="circ" :stroke-dashoffset="circ * (1 - progress)" />
      </svg>
      <div class="center">
        <div class="time">{{ mmss }}</div>
        <div class="phase-name">{{ phaseName }}{{ running ? '中' : '' }}</div>
      </div>
    </div>
    <div class="actions">
      <button class="btn-primary main" @click="toggleRun">{{ running ? '暂停' : (started ? '继续' : '开始专注') }}</button>
      <button class="btn-ghost" @click="reset">重置</button>
    </div>
    <p class="hint">今日已完成 {{ todayCount }} 个番茄 · 累计 {{ totalCount }} 个</p>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'

const phases = [
  { id: 'focus', name: '专注', min: 25 },
  { id: 'short', name: '短休息', min: 5 },
  { id: 'long', name: '长休息', min: 15 },
]
const phase = ref('focus')
const remain = ref(25 * 60)
const running = ref(false)
const started = ref(false)
let timer = null
let endAt = 0

const KEY = 'banyanbaum-pomodoro'
const stats = ref(loadStats())
function loadStats() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { total: 0, days: {} } } catch { return { total: 0, days: {} } }
}
function todayKey() {
  const d = new Date()
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}
const todayCount = computed(() => stats.value.days[todayKey()] || 0)
const totalCount = computed(() => stats.value.total)

const total = computed(() => phases.find(p => p.id === phase.value).min * 60)
const progress = computed(() => total.value ? 1 - remain.value / total.value : 0)
const circ = 2 * Math.PI * 88
const mmss = computed(() => String(Math.floor(remain.value / 60)).padStart(2, '0') + ':' + String(remain.value % 60).padStart(2, '0'))
const phaseName = computed(() => phases.find(p => p.id === phase.value).name)

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[0, 0.35, 0.7].forEach(t => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = 880; o.type = 'sine'
      g.gain.setValueAtTime(0.25, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3)
      o.connect(g); g.connect(ctx.destination)
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.32)
    })
    if (navigator.vibrate) navigator.vibrate([200, 100, 200])
  } catch {}
}

function finish() {
  stopTimer()
  running.value = false
  started.value = false
  beep()
  if (phase.value === 'focus') {
    stats.value.total++
    stats.value.days[todayKey()] = (stats.value.days[todayKey()] || 0) + 1
    localStorage.setItem(KEY, JSON.stringify(stats.value))
    setPhase(todayCount.value % 4 === 0 ? 'long' : 'short')
  } else {
    setPhase('focus')
  }
}

function tick() {
  remain.value = Math.max(0, Math.round((endAt - Date.now()) / 1000))
  if (remain.value <= 0) finish()
}
function stopTimer() { if (timer) { clearInterval(timer); timer = null } }

function toggleRun() {
  if (running.value) {
    stopTimer()
    running.value = false
    return
  }
  endAt = Date.now() + remain.value * 1000
  timer = setInterval(tick, 250)
  running.value = true
  started.value = true
}
function setPhase(id) {
  stopTimer()
  running.value = false
  started.value = false
  phase.value = id
  remain.value = phases.find(p => p.id === id).min * 60
}
function reset() { setPhase(phase.value) }

onUnmounted(stopTimer)
</script>

<style scoped>
.pomo-tool { text-align: center; }
.phases { display: flex; gap: 8px; justify-content: center; margin-bottom: 20px; flex-wrap: wrap; }
.chip {
  padding: 7px 16px; border-radius: 999px; cursor: pointer; font-size: 0.8125rem;
  border: 1px solid var(--border); background: transparent; color: var(--text-primary);
}
.chip.active { background: var(--accent); border-color: var(--accent); color: #fff; }
.ring-wrap { position: relative; width: 240px; height: 240px; margin: 0 auto 22px; }
.ring { width: 100%; height: 100%; transform: rotate(-90deg); }
.track { fill: none; stroke: var(--border); stroke-width: 10; }
.bar {
  fill: none; stroke: var(--accent); stroke-width: 10; stroke-linecap: round;
  transition: stroke-dashoffset .3s linear;
}
.center {
  position: absolute; inset: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 4px;
}
.time { font-size: 3.25rem; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--text-primary); line-height: 1; }
.phase-name { font-size: 0.875rem; color: var(--text-secondary); }
.actions { display: flex; gap: 10px; justify-content: center; }
.btn-primary {
  padding: 12px 34px; border-radius: 999px; border: none; cursor: pointer;
  background: var(--accent); color: #fff; font-size: 1rem; font-weight: 600;
}
.btn-ghost {
  padding: 12px 22px; border-radius: 999px; cursor: pointer; font-size: 0.9375rem;
  border: 1px solid var(--border); background: transparent; color: var(--text-primary);
}
.hint { font-size: 0.8125rem; color: var(--text-secondary); margin-top: 18px; }
</style>
