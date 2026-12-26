<template>
  <div class="noise-tool">
    <div class="grid">
      <button v-for="s in sounds" :key="s.id" class="sound" :class="{ active: current === s.id && playing }" @click="toggle(s.id)">
        <span class="icon">{{ s.icon }}</span>
        <span class="label">{{ s.name }}</span>
        <span v-if="current === s.id && playing" class="playing">播放中</span>
      </button>
    </div>
    <div class="controls">
      <label>音量</label>
      <input type="range" min="0" max="100" v-model.number="volume" @input="applyVolume">
      <span>{{ volume }}%</span>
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
    <p class="hint">声音由浏览器实时合成，不用下载，锁屏/切后台可能被系统暂停。</p>
  </div>
</template>

<script setup>
import { ref, onUnmounted } from 'vue'

const sounds = [
  { id: 'white', name: '白噪音', icon: '🌫️' },
  { id: 'pink', name: '粉噪音', icon: '🌸' },
  { id: 'brown', name: '棕噪音', icon: '🌰' },
  { id: 'rain', name: '雨声', icon: '🌧️' },
  { id: 'ocean', name: '海浪', icon: '🌊' },
  { id: 'wind', name: '风声', icon: '🍃' },
]
const current = ref('')
const playing = ref(false)
const volume = ref(60)
const sleepMin = ref(0)
const sleepLeft = ref('')

let ctx = null
let master = null
let nodes = []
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

function build(id) {
  const src = ctx.createBufferSource()
  src.loop = true
  nodes.push(src)
  if (id === 'white' || id === 'pink' || id === 'brown') {
    src.buffer = noiseBuffer(id)
    src.connect(master)
  } else if (id === 'rain') {
    src.buffer = noiseBuffer('pink')
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000
    src.connect(hp); hp.connect(lp); lp.connect(master)
    nodes.push(hp, lp)
  } else if (id === 'ocean') {
    src.buffer = noiseBuffer('brown')
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500
    const g = ctx.createGain(); g.gain.value = 0.6
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.35
    lfo.connect(lfoGain); lfoGain.connect(g.gain)
    src.connect(lp); lp.connect(g); g.connect(master)
    lfo.start(); nodes.push(lp, g, lfo, lfoGain)
  } else if (id === 'wind') {
    src.buffer = noiseBuffer('pink')
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.6
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 220
    lfo.connect(lfoGain); lfoGain.connect(bp.frequency)
    src.connect(bp); bp.connect(master)
    lfo.start(); nodes.push(bp, lfo, lfoGain)
  }
  src.start()
}

function stopAll() {
  for (const n of nodes) { try { n.stop && n.stop() } catch {} try { n.disconnect() } catch {} }
  nodes = []
  playing.value = false
}

function toggle(id) {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  if (playing.value && current.value === id) { stopAll(); return }
  stopAll()
  current.value = id
  applyVolume()
  build(id)
  playing.value = true
  if (sleepMin.value) setSleep(sleepMin.value)
}

function applyVolume() {
  if (master) master.gain.value = (volume.value / 100) * 0.9
}

function setSleep(m) {
  sleepMin.value = m
  clearTimeout(sleepTimer); clearInterval(sleepTick)
  sleepLeft.value = ''
  if (!m || !playing.value) return
  const end = Date.now() + m * 60000
  const tick = () => {
    const left = Math.max(0, end - Date.now())
    sleepLeft.value = Math.floor(left / 60000) + ' 分 ' + String(Math.floor(left / 1000) % 60).padStart(2, '0') + ' 秒'
  }
  tick()
  sleepTick = setInterval(tick, 1000)
  sleepTimer = setTimeout(() => { stopAll(); sleepLeft.value = ''; clearInterval(sleepTick) }, m * 60000)
}

onUnmounted(() => { stopAll(); clearTimeout(sleepTimer); clearInterval(sleepTick); if (ctx) ctx.close() })
</script>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
.sound {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 18px 6px 14px; border-radius: 16px; cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-card, var(--bg-muted));
  color: var(--text-primary); transition: border-color .2s, background .2s;
}
.sound.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
.icon { font-size: 1.75rem; }
.label { font-size: 0.875rem; font-weight: 600; }
.playing { font-size: 0.6875rem; color: var(--accent); }
.controls { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; font-size: 0.875rem; color: var(--text-primary); }
.controls label { flex-shrink: 0; color: var(--text-secondary); }
.controls input[type="range"] { flex: 1; accent-color: var(--accent); }
.chips { display: flex; gap: 8px; flex-wrap: wrap; }
.chip {
  padding: 6px 14px; border-radius: 999px; cursor: pointer; font-size: 0.8125rem;
  border: 1px solid var(--border); background: transparent; color: var(--text-primary);
}
.chip.active { background: var(--accent); border-color: var(--accent); color: #fff; }
.hint { font-size: 0.75rem; color: var(--text-secondary); text-align: center; margin-top: 10px; }
</style>
