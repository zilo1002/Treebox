<template>
  <div class="noise-tool">
    <p class="tip">点选多个声音可以组合混音，每个声音单独调音量</p>
    <div class="grid">
      <div v-for="s in sounds" :key="s.id" class="sound" :class="{ active: active[s.id] }">
        <button class="sound-main" @click="toggle(s.id)">
          <span class="icon">{{ s.icon }}</span>
          <span class="label">{{ s.name }}</span>
        </button>
        <input v-if="active[s.id]" type="range" min="0" max="100" v-model.number="vols[s.id]" @input="applyVol(s.id)" class="vol">
      </div>
    </div>
    <div class="controls">
      <label>总音量</label>
      <input type="range" min="0" max="100" v-model.number="masterVol" @input="applyMaster">
      <span>{{ masterVol }}%</span>
      <button v-if="anyActive" class="stop-all" @click="stopAll">全部停止</button>
    </div>
    <div class="controls">
      <label>定时关闭</label>
      <div class="chips">
        <button v-for="m in [0, 15, 30, 60]" :key="m" class="chip" :class="{ active: sleepMin === m }" @click="setSleep(m)">
          {{ m === 0 ? '不定时' : m + ' 分钟' }}
        </button>
      </div>
    </div>
    <p v-if="sleepLeft" class="hint">{{ sleepLeft }} 后自动停止</p>
    <p class="hint">声音由浏览器实时合成，可任意组合；锁屏/切后台可能被系统暂停。</p>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onUnmounted } from 'vue'

// recipe: [噪声类型, 滤波类型, 频率, Q, LFO频率, LFO深度, 特殊]
const sounds = [
  { id: 'white', name: '白噪音', icon: '🌫️', r: ['white'] },
  { id: 'pink', name: '粉噪音', icon: '🌸', r: ['pink'] },
  { id: 'brown', name: '棕噪音', icon: '🌰', r: ['brown'] },
  { id: 'rain', name: '雨声', icon: '🌧️', r: ['pink', 'bandpass', 1800, 0.4] },
  { id: 'rain-window', name: '窗边雨', icon: '🪟', r: ['pink', 'lowpass', 900, 0.5] },
  { id: 'thunder-rain', name: '雷雨', icon: '⛈️', r: ['brown', 'lowpass', 400, 0.5, 0.05, 150] },
  { id: 'ocean', name: '海浪', icon: '🌊', r: ['brown', 'lowpass', 500, 0.5, 0.08, 200, 'gainlfo'] },
  { id: 'stream', name: '溪流', icon: '🏞️', r: ['pink', 'bandpass', 900, 0.8, 0.3, 300] },
  { id: 'waterfall', name: '瀑布', icon: '💦', r: ['white', 'lowpass', 2500, 0.4] },
  { id: 'wind', name: '风声', icon: '🍃', r: ['pink', 'bandpass', 400, 0.6, 0.05, 220] },
  { id: 'forest-wind', name: '林间风', icon: '🌲', r: ['pink', 'bandpass', 700, 1.2, 0.07, 350] },
  { id: 'campfire', name: '篝火', icon: '🔥', r: ['brown', 'lowpass', 600, 0.5, 0, 0, 'crackle'] },
  { id: 'fan', name: '电风扇', icon: '🌀', r: ['pink', 'lowpass', 700, 0.5, 0.9, 60] },
  { id: 'ac', name: '空调声', icon: '❄️', r: ['white', 'lowpass', 450, 0.5] },
  { id: 'airplane', name: '飞机舱', icon: '✈️', r: ['brown', 'lowpass', 350, 0.5] },
  { id: 'train', name: '火车', icon: '🚂', r: ['brown', 'bandpass', 300, 1, 1.6, 80] },
  { id: 'cafe', name: '咖啡馆', icon: '☕', r: ['pink', 'bandpass', 600, 0.5, 0.15, 150] },
  { id: 'library', name: '图书馆', icon: '📚', r: ['pink', 'lowpass', 350, 0.5] },
  { id: 'keyboard', name: '键盘声', icon: '⌨️', r: ['white', 'highpass', 3000, 0.5, 0, 0, 'ticks'] },
  { id: 'clock', name: '钟表滴答', icon: '🕰️', r: ['white', 'bandpass', 2000, 8, 0, 0, 'tick1'] },
  { id: 'cat-purr', name: '猫呼噜', icon: '🐱', r: ['brown', 'lowpass', 180, 1, 25, 60] },
  { id: 'crickets', name: '虫鸣', icon: '🦗', r: ['white', 'bandpass', 4500, 12, 13, 400] },
  { id: 'birds', name: '清晨鸟鸣', icon: '🐦', r: ['white', 'bandpass', 3200, 10, 0.4, 900] },
  { id: 'night', name: '夏夜', icon: '🌙', r: ['pink', 'bandpass', 3800, 6, 9, 500] },
  { id: 'snow-walk', name: '雪地脚步', icon: '❄️', r: ['white', 'bandpass', 1200, 1, 0, 0, 'steps'] },
  { id: 'shower', name: '淋浴', icon: '🚿', r: ['white', 'bandpass', 3000, 0.4] },
  { id: 'fountain', name: '喷泉', icon: '⛲', r: ['pink', 'bandpass', 1400, 0.6, 0.5, 400] },
  { id: 'lake', name: '湖畔', icon: '🦢', r: ['pink', 'lowpass', 800, 0.5, 0.1, 200, 'gainlfo'] },
  { id: 'mountain', name: '山间', icon: '⛰️', r: ['pink', 'bandpass', 500, 0.8, 0.04, 260] },
  { id: 'desert-wind', name: '沙漠风', icon: '🏜️', r: ['pink', 'bandpass', 300, 0.5, 0.03, 140] },
  { id: 'subway', name: '地铁', icon: '🚇', r: ['brown', 'bandpass', 250, 1, 0.5, 60] },
  { id: 'office', name: '办公室', icon: '💼', r: ['pink', 'lowpass', 500, 0.5, 0.2, 100] },
  { id: 'rain-roof', name: '铁皮屋雨', icon: '🏠', r: ['white', 'bandpass', 2600, 0.7] },
  { id: 'bamboo', name: '竹林', icon: '🎋', r: ['pink', 'bandpass', 1100, 2, 0.12, 500] },
  { id: 'fireplace', name: '壁炉', icon: '🪵', r: ['brown', 'lowpass', 500, 0.5, 0, 0, 'crackle'] },
  { id: 'womb', name: '子宫声', icon: '👶', r: ['brown', 'lowpass', 220, 1, 1.1, 40, 'gainlfo'] },
]

const active = reactive({})
const vols = reactive({})
sounds.forEach(s => { vols[s.id] = 60 })
const masterVol = ref(80)
const sleepMin = ref(0)
const sleepLeft = ref('')
const anyActive = computed(() => Object.values(active).some(Boolean))

let ctx = null
let master = null
const chains = {}
let sleepTimer = null
let sleepTick = null

function noiseBuffer(type) {
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  let last = 0, b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    if (type === 'brown') {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5
    } else if (type === 'pink') {
      b0 = 0.99765 * b0 + white * 0.0990460
      b1 = 0.96300 * b1 + white * 0.2965164
      b2 = 0.57000 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22
    } else {
      data[i] = white * 0.6
    }
  }
  return buf
}

function build(s) {
  const [type, fType, freq, q, lfoHz, lfoDepth, special] = s.r
  const nodes = []
  const gain = ctx.createGain()
  gain.gain.value = vols[s.id] / 100
  gain.connect(master)
  nodes.push(gain)

  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(type)
  src.loop = true
  nodes.push(src)

  let head = src
  if (fType) {
    const f = ctx.createBiquadFilter()
    f.type = fType; f.frequency.value = freq; f.Q.value = q || 0.5
    src.connect(f); head = f; nodes.push(f)
    if (lfoHz && special !== 'gainlfo') {
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoHz
      const lg = ctx.createGain(); lg.gain.value = lfoDepth || 100
      lfo.connect(lg); lg.connect(f.frequency); lfo.start()
      nodes.push(lfo, lg)
    }
  }
  if (special === 'gainlfo') {
    const g = ctx.createGain(); g.gain.value = 0.65
    const lfo = ctx.createOscillator(); lfo.frequency.value = lfoHz || 0.08
    const lg = ctx.createGain(); lg.gain.value = 0.35
    lfo.connect(lg); lg.connect(g.gain); lfo.start()
    head.connect(g); g.connect(gain)
    nodes.push(g, lfo, lg)
  } else {
    head.connect(gain)
  }
  src.start()

  // 特殊节奏层：噼啪 / 滴答 / 脚步，用定时短脉冲叠加
  if (special === 'crackle' || special === 'ticks' || special === 'tick1' || special === 'steps') {
    const interval = special === 'tick1' ? 1000 : special === 'steps' ? 650 : 90
    const t = setInterval(() => {
      if (special === 'crackle' && Math.random() > 0.35) return
      if (special === 'ticks' && Math.random() > 0.5) return
      const o = ctx.createBufferSource()
      o.buffer = noiseBuffer('white')
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = special === 'steps' ? 500 : 1800 + Math.random() * 1500
      f.Q.value = 2
      const g = ctx.createGain()
      const now = ctx.currentTime
      g.gain.setValueAtTime(special === 'steps' ? 0.5 : 0.18, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + (special === 'steps' ? 0.18 : 0.04))
      o.connect(f); f.connect(g); g.connect(gain)
      o.start(now, Math.random() * 2, 0.25)
    }, interval)
    nodes.push({ stop: () => clearInterval(t), disconnect: () => {} })
  }
  return { nodes, gain }
}

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    master.connect(ctx.destination)
    applyMaster()
  }
  if (ctx.state === 'suspended') ctx.resume()
}

function toggle(id) {
  ensureCtx()
  if (active[id]) {
    stopOne(id)
  } else {
    const s = sounds.find(x => x.id === id)
    chains[id] = build(s)
    active[id] = true
    if (sleepMin.value) setSleep(sleepMin.value)
  }
}
function stopOne(id) {
  const c = chains[id]
  if (c) for (const n of c.nodes) { try { n.stop && n.stop() } catch {} try { n.disconnect() } catch {} }
  delete chains[id]
  active[id] = false
}
function stopAll() {
  Object.keys(chains).forEach(stopOne)
  sleepLeft.value = ''
  clearTimeout(sleepTimer); clearInterval(sleepTick)
}
function applyVol(id) {
  if (chains[id]) chains[id].gain.gain.value = vols[id] / 100
}
function applyMaster() {
  if (master) master.gain.value = (masterVol.value / 100) * 0.9
}
function setSleep(m) {
  sleepMin.value = m
  clearTimeout(sleepTimer); clearInterval(sleepTick)
  sleepLeft.value = ''
  if (!m || !anyActive.value) return
  const end = Date.now() + m * 60000
  const tick = () => {
    const left = Math.max(0, end - Date.now())
    sleepLeft.value = Math.floor(left / 60000) + ' 分 ' + String(Math.floor(left / 1000) % 60).padStart(2, '0') + ' 秒'
  }
  tick()
  sleepTick = setInterval(tick, 1000)
  sleepTimer = setTimeout(stopAll, m * 60000)
}

onUnmounted(() => { stopAll(); if (ctx) ctx.close() })
</script>

<style scoped>
.tip { font-size: 0.8125rem; color: var(--text-secondary); text-align: center; margin-bottom: 14px; }
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
.sound {
  display: flex; flex-direction: column; align-items: stretch; gap: 2px;
  padding: 12px 8px 10px; border-radius: 16px;
  border: 1px solid var(--border); background: var(--bg-card, var(--bg-muted));
  transition: border-color .2s, background .2s;
}
.sound.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
.sound-main {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  border: none; background: transparent; cursor: pointer; color: var(--text-primary);
  padding: 2px 0;
}
.icon { font-size: 1.625rem; }
.label { font-size: 0.8125rem; font-weight: 600; }
.vol { width: 100%; accent-color: var(--accent); margin-top: 4px; }
.controls { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; font-size: 0.875rem; color: var(--text-primary); }
.controls label { flex-shrink: 0; color: var(--text-secondary); }
.controls input[type="range"] { flex: 1; accent-color: var(--accent); }
.stop-all {
  padding: 6px 14px; border-radius: 999px; cursor: pointer; font-size: 0.8125rem;
  border: 1px solid #e05252; background: transparent; color: #e05252; flex-shrink: 0;
}
.chips { display: flex; gap: 8px; flex-wrap: wrap; }
.chip {
  padding: 6px 14px; border-radius: 999px; cursor: pointer; font-size: 0.8125rem;
  border: 1px solid var(--border); background: transparent; color: var(--text-primary);
}
.chip.active { background: var(--accent); border-color: var(--accent); color: #fff; }
.hint { font-size: 0.75rem; color: var(--text-secondary); text-align: center; margin-top: 10px; }
</style>
