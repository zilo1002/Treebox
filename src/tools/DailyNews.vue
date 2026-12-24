<template>
  <div class="daily-news">
    <div class="dn-head">
      <div>
        <h2>🗞️ 每日资讯</h2>
        <p v-if="data" class="dn-meta">
          {{ data.date }} · 共 {{ data.totals.items }} 条 ·
          {{ data.totals.fullSubcategories }}/{{ data.totals.subcategories }} 个子分类满 3 条
          <span v-if="data.totals.shortSubcategories">
            · {{ data.totals.shortSubcategories }} 个来源不足已标注
          </span>
        </p>
        <p v-else class="dn-meta">时尚 / AI / 健康，每天自动抓取更新</p>
      </div>
      <button class="dn-retry" @click="load" :disabled="loading">
        {{ loading ? '加载中…' : '刷新' }}
      </button>
    </div>

    <div v-if="loading && !data" class="dn-state">正在加载今日资讯…</div>
    <div v-else-if="error && !data" class="dn-state dn-error">
      <p>资讯数据没加载出来（{{ error }}）。</p>
      <p>可能是网络问题，或者今天的数据还没生成。</p>
      <button class="dn-retry" @click="load">再试一次</button>
    </div>

    <template v-if="data">
      <!-- 三大区 -->
      <div class="dn-tabs">
        <button v-for="sec in data.sections" :key="sec.id"
          :class="{ active: sec.id === sectionId }"
          @click="selectSection(sec.id)">
          {{ sec.name }}<span class="dn-tab-count">{{ sectionCount(sec) }}</span>
        </button>
      </div>

      <!-- 大类筛选 -->
      <div class="dn-chips">
        <button :class="{ active: catName === '全部' }" @click="selectCat('全部')">全部</button>
        <button v-for="cat in section.categories" :key="cat.name"
          :class="{ active: catName === cat.name }"
          @click="selectCat(cat.name)">{{ cat.name }}</button>
      </div>

      <!-- 子分类筛选：全部呈现，不轮换 -->
      <div class="dn-chips dn-chips-sub">
        <button :class="{ active: subName === '全部' }" @click="subName = '全部'">全部子分类</button>
        <button v-for="sub in visibleSubs" :key="sub.cat + '/' + sub.name"
          :class="{ active: subName === sub.name && catName === sub.cat, short: sub.short }"
          @click="selectSub(sub)">
          {{ sub.name }} {{ sub.count }}/{{ sub.target }}{{ sub.short ? ' ·不足' : '' }}
        </button>
      </div>

      <p v-if="selectedShortNote" class="dn-short-note">⚠️ {{ selectedShortNote }}，没拿编的内容凑数。</p>

      <div v-if="!items.length" class="dn-state">这个分类今天没有抓到条目，已标注来源不足。</div>

      <div class="dn-grid">
        <article v-for="it in items" :key="it.id" class="dn-card"
          :class="{ flipped: flipped.has(it.id) }"
          role="button" tabindex="0"
          @click="toggle(it.id)" @keyup.enter="toggle(it.id)">
          <div class="dn-card-inner">
            <!-- 正面：总结 -->
            <div class="dn-face dn-front">
              <div v-if="sectionId === 'fashion'" class="dn-imgwrap">
                <img v-if="it.imageUrl && !imgErr.has(it.id)" :src="it.imageUrl"
                  :alt="it.title" loading="lazy" referrerpolicy="no-referrer"
                  @error="imgErr.add(it.id)" />
                <div v-else class="dn-imgfallback">{{ it.sub }}</div>
              </div>
              <div class="dn-body">
                <div class="dn-tags">
                  <span class="dn-tag">{{ it.cat }} · {{ it.sub }}</span>
                  <span class="dn-fresh">{{ freshness(it) }}</span>
                </div>
                <h3>{{ it.title }}</h3>
                <p class="dn-summary">{{ it.summary }}</p>
                <div class="dn-foot">
                  <span>{{ it.sourceName }} · {{ it.publishedAt }}</span>
                  <span class="dn-flip-hint">点卡片看原文 ↻</span>
                </div>
              </div>
            </div>
            <!-- 背面：原文 -->
            <div class="dn-face dn-back">
              <div class="dn-back-head">
                <strong>{{ it.excerptOnly ? '原文节选' : '原文' }}</strong>
                <span>{{ it.sourceName }} · {{ it.publishedAt }} · {{ freshness(it) }}</span>
              </div>
              <div class="dn-original" @click.stop @touchmove.stop>
                <p v-for="(para, i) in it.original.split('\n\n')" :key="i">{{ para }}</p>
              </div>
              <div class="dn-foot">
                <a :href="it.sourceUrl" target="_blank" rel="noopener noreferrer" @click.stop>
                  出处原文链接
                </a>
                <span class="dn-flip-hint">点卡片翻回 ↻</span>
              </div>
            </div>
          </div>
        </article>
      </div>

      <p class="dn-generated">数据生成于 {{ data.generatedAt }}（{{ data.timezone }}），爬虫自动抓取，来源与日期见每张卡。</p>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'

const props = defineProps({ tool: { type: Object, default: null } })

const data = ref(null)
const loading = ref(false)
const error = ref('')
const sectionId = ref(props.tool?.view || 'fashion')
const catName = ref('全部')
const subName = ref('全部')
const flipped = ref(new Set())
const imgErr = ref(new Set())

async function load() {
  loading.value = true
  error.value = ''
  try {
    const url = `${import.meta.env.BASE_URL}data/daily.json?t=${Date.now()}`
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    data.value = await res.json()
    if (!data.value.sections?.some(s => s.id === sectionId.value)) {
      sectionId.value = data.value.sections[0].id
    }
  } catch (e) {
    error.value = e.message || '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)

const section = computed(() =>
  data.value?.sections.find(s => s.id === sectionId.value) || data.value?.sections[0])

function sectionCount(sec) {
  return sec.categories.reduce((n, c) =>
    n + c.subcategories.reduce((m, s) => m + s.count, 0), 0)
}

const visibleSubs = computed(() => {
  if (!section.value) return []
  const cats = catName.value === '全部'
    ? section.value.categories
    : section.value.categories.filter(c => c.name === catName.value)
  return cats.flatMap(c => c.subcategories.map(s => ({ ...s, cat: c.name })))
})

const items = computed(() => {
  if (!section.value) return []
  const out = []
  for (const cat of section.value.categories) {
    if (catName.value !== '全部' && cat.name !== catName.value) continue
    for (const sub of cat.subcategories) {
      if (subName.value !== '全部' && sub.name !== subName.value) continue
      for (const it of sub.items) out.push({ ...it, cat: cat.name, sub: sub.name })
    }
  }
  return out
})

const selectedShortNote = computed(() => {
  if (subName.value === '全部') return ''
  const sub = visibleSubs.value.find(s => s.name === subName.value)
  return sub?.short ? `${sub.cat} · ${sub.name}：${sub.note}` : ''
})

function selectSection(id) {
  sectionId.value = id
  catName.value = '全部'
  subName.value = '全部'
}
function selectCat(name) {
  catName.value = name
  subName.value = '全部'
}
function selectSub(sub) {
  catName.value = sub.cat
  subName.value = sub.name
}
function toggle(id) {
  const next = new Set(flipped.value)
  next.has(id) ? next.delete(id) : next.add(id)
  flipped.value = next
}

function freshness(it) {
  if (!it.dateKnown) return '日期未标注'
  const base = data.value?.date ? new Date(data.value.date + 'T00:00:00') : new Date()
  const pub = new Date(it.publishedAt + 'T00:00:00')
  const days = Math.round((base - pub) / 86400000)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 30) return `${days} 天前`
  if (days < 365) return `${Math.floor(days / 30)} 个月前`
  return `${Math.floor(days / 365)} 年前`
}
</script>

<style scoped>
.daily-news { max-width: 960px; margin: 0 auto; }
.dn-head {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 12px; margin-bottom: 12px;
}
.dn-head h2 { font-size: 1.25rem; color: var(--text-primary); }
.dn-meta { font-size: 0.8125rem; color: var(--text-tertiary); margin-top: 4px; }
.dn-retry {
  flex: none; padding: 7px 14px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--accent, #356B57); font-size: 0.8125rem;
}
.dn-retry:disabled { opacity: 0.55; cursor: default; }
.dn-state {
  text-align: center; padding: 40px 16px; color: var(--text-tertiary);
  background: var(--bg-raised); border: 1px solid var(--border);
  border-radius: var(--radius); line-height: 1.7;
}
.dn-error { color: var(--text-secondary); }
.dn-error .dn-retry { margin-top: 10px; }

.dn-tabs { display: flex; gap: 8px; margin-bottom: 10px; }
.dn-tabs button {
  flex: 1; padding: 10px 6px; border-radius: var(--radius); cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--text-secondary); font-size: 0.9375rem; font-weight: 500;
}
.dn-tabs button.active {
  background: var(--accent, #356B57); border-color: var(--accent, #356B57);
  color: #FAFBF7;
}
.dn-tab-count { font-size: 0.75rem; opacity: 0.75; margin-left: 5px; }

.dn-chips {
  display: flex; gap: 6px; overflow-x: auto; padding-bottom: 6px;
  margin-bottom: 4px; scrollbar-width: none;
}
.dn-chips::-webkit-scrollbar { display: none; }
.dn-chips button {
  flex: none; padding: 5px 12px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--border); background: var(--bg-raised);
  color: var(--text-secondary); font-size: 0.8125rem; white-space: nowrap;
}
.dn-chips button.active {
  border-color: var(--accent, #356B57); color: var(--accent, #356B57);
  font-weight: 600;
}
.dn-chips button.short { color: #B4652A; }
.dn-short-note {
  font-size: 0.8125rem; color: #B4652A; margin: 6px 2px 10px;
}

.dn-grid {
  display: grid; grid-template-columns: 1fr; gap: 12px; margin-top: 8px;
}
@media (min-width: 640px) { .dn-grid { grid-template-columns: repeat(2, 1fr); } }
@media (min-width: 900px) { .dn-grid { grid-template-columns: repeat(3, 1fr); } }

.dn-card { perspective: 1200px; height: 380px; cursor: pointer; outline: none; }
.dn-card-inner {
  position: relative; width: 100%; height: 100%;
  transition: transform 0.55s cubic-bezier(0.2, 0.7, 0.3, 1);
  transform-style: preserve-3d;
}
.dn-card.flipped .dn-card-inner { transform: rotateY(180deg); }
.dn-face {
  position: absolute; inset: 0; overflow: hidden;
  backface-visibility: hidden; -webkit-backface-visibility: hidden;
  background: var(--bg-raised, #FAFBF7);
  border: 1px solid var(--border); border-radius: var(--radius);
  display: flex; flex-direction: column;
}
.dn-back { transform: rotateY(180deg); padding: 14px; }

.dn-imgwrap { flex: none; height: 150px; background: var(--bg-muted, #EEF3EC); }
.dn-imgwrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
.dn-imgfallback {
  height: 100%; display: flex; align-items: center; justify-content: center;
  color: var(--accent, #356B57); font-size: 1.05rem; letter-spacing: 0.35em;
  background: linear-gradient(150deg, var(--bg-muted, #EEF3EC), var(--bg-raised, #FAFBF7));
}
.dn-body { flex: 1; display: flex; flex-direction: column; padding: 12px 14px; min-height: 0; }
.dn-tags {
  display: flex; justify-content: space-between; gap: 8px;
  font-size: 0.75rem; margin-bottom: 6px;
}
.dn-tag { color: var(--accent, #356B57); font-weight: 600; }
.dn-fresh { color: var(--text-tertiary); flex: none; }
.dn-body h3 {
  font-size: 0.98rem; line-height: 1.45; color: var(--text-primary);
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical;
  overflow: hidden;
}
.dn-summary {
  margin-top: 7px; font-size: 0.85rem; line-height: 1.65;
  color: var(--text-secondary);
  display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical;
  overflow: hidden;
}
.dn-foot {
  margin-top: auto; padding-top: 9px;
  display: flex; justify-content: space-between; gap: 8px;
  font-size: 0.75rem; color: var(--text-tertiary);
}
.dn-foot a { color: var(--accent, #356B57); text-decoration: none; }
.dn-flip-hint { flex: none; }

.dn-back-head {
  display: flex; justify-content: space-between; gap: 8px; flex: none;
  font-size: 0.78rem; color: var(--text-tertiary);
  padding-bottom: 8px; border-bottom: 1px solid var(--border);
}
.dn-back-head strong { color: var(--accent, #356B57); }
.dn-original {
  flex: 1; overflow-y: auto; min-height: 0; padding: 10px 2px;
  font-size: 0.87rem; line-height: 1.75; color: var(--text-primary);
  -webkit-overflow-scrolling: touch; cursor: text;
}
.dn-original p { margin-bottom: 0.8em; text-indent: 2em; }
.dn-generated {
  text-align: center; font-size: 0.75rem; color: var(--text-tertiary);
  margin: 16px 0 4px;
}
</style>
