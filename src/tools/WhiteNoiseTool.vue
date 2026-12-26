<template>
  <div class="noise-tool">
    <p class="tip">点选多个声音可以组合混音，每个声音单独调音量</p>
    <div class="grid">
      <div v-for="s in sounds" :key="s.id" class="sound" :class="{ active: active[s.id] }">
        <button class="sound-main" @pointerdown="preload(s)" @click="toggle(s.id)">
          <span class="icon">{{ s.icon }}</span>
          <span class="label">{{ loading[s.id] ? '加载中…' : s.name }}</span>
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
    <p class="hint">雨声、海浪等是真实录音（Blanket 开源项目，CC0/CC BY/公版），白/粉/棕噪音为合成；可任意组合混音。</p>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onUnmounted } from 'vue'

// 真实录音（Blanket 开源项目收录的 CC0/CC BY/公版录音，经 jsDelivr 加载）
const CDN = 'https://cdn.jsdelivr.net/gh/rafaelmardojai/blanket@master/data/resources/sounds/'
const sounds = [
  { id: 'rain', name: '雨声', icon: '🌧️', file: 'rain.ogg' },
  { id: 'storm', name: '雷雨', icon: '⛈️', file: 'storm.ogg' },
  { id: 'waves', name: '海浪', icon: '🌊', file: 'waves.ogg' },
  { id: 'stream', name: '溪流', icon: '🏞️', file: 'stream.ogg' },
  { id: 'wind', name: '风声', icon: '🍃', file: 'wind.ogg' },
  { id: 'fireplace', name: '壁炉篝火', icon: '🔥', file: 'fireplace.ogg' },
  { id: 'birds', name: '鸟鸣', icon: '🐦', file: 'birds.ogg' },
  { id: 'summer-night', name: '夏夜虫鸣', icon: '🦗', file: 'summer-night.ogg' },
  { id: 'coffee-shop', name: '咖啡馆', icon: '☕', file: 'coffee-shop.ogg' },
  { id: 'city', name: '城市夜晚', icon: '🌃', file: 'city.ogg' },
  { id: 'train', name: '火车', icon: '🚂', file: 'train.ogg' },
  { id: 'boat', name: '船上', icon: '⛵', file: 'boat.ogg' },
  { id: 'white', name: '白噪音', icon: '🌫️', synth: 'white' },
  { id: 'pink', name: '粉噪音', icon: '🌸', synth: 'pink' },
  { id: 'brown', name: '棕噪音', icon: '🌰', synth: 'brown' },
]

const active = reactive({})
const loading = reactive({})
const audioCache = {}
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
  if (s.file) {
    const audio = preload(s)
    audio.volume = (vols[s.id] / 100) * (masterVol.value / 100)
    if (audio.readyState < 3) {
      loading[s.id] = true
      audio.addEventListener('canplay', () => { loading[s.id] = false }, { once: true })
    }
    audio.play()
    return { audio, gain: null, nodes: [] }
  }
  ensureCtx()
  const nodes = []
  const gain = ctx.createGain()
  gain.gain.value = vols[s.id] / 100
  gain.connect(master)
  nodes.push(gain)
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(s.synth)
  src.loop = true
  src.connect(gain)
  src.start()
  nodes.push(src)
  return { audio: null, gain, nodes }
}

function preload(s) {
  if (!s.file) return null
  if (!audioCache[s.id]) {
    const audio = new Audio()
    audio.preload = 'auto'
    audio.loop = true
    audio.src = CDN + s.file
    audio.load()
    audioCache[s.id] = audio
  }
  return audioCache[s.id]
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
  if (c && c.audio) { c.audio.pause() }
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
  const c = chains[id]
  if (!c) return
  if (c.audio) c.audio.volume = (vols[id] / 100) * (masterVol.value / 100)
  if (c.gain) c.gain.gain.value = vols[id] / 100
}
function applyMaster() {
  if (master) master.gain.value = (masterVol.value / 100) * 0.9
  Object.keys(chains).forEach(applyVol)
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

const preloadTimers = sounds.filter(s => s.file).map((s, i) =>
  setTimeout(() => preload(s), 600 + i * 700))
onUnmounted(() => { preloadTimers.forEach(clearTimeout); stopAll(); if (ctx) ctx.close() })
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
