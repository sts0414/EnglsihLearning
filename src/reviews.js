// 單字卡複習進度：存在 localStorage 的 el:reviews（以卡片 id 為 key）
import { load, save } from './storage.js'
// 完整題庫由 scripts/build-words.mjs 產生（NGSL 1.2 + TSL 1.2 + ECDICT）
import allWords from './data/words.json'
// 手寫例句（以單字為 key）
import examples from './data/examples.json'
import { loadCustomWords } from './customWords.js'

const KEY = 'reviews'

export function loadReviews() {
  return load(KEY, {})
}
export function saveReviews(map) {
  save(KEY, map)
}
export function saveReview(state) {
  const all = loadReviews()
  all[state.id] = state
  saveReviews(all)
}

// 更新某張卡的額外欄位（想了解、AI 例句…），會跟著複習進度同步到雲端
export function updateReview(id, patch) {
  const all = loadReviews()
  const cur = all[id] || { id, interval: 0, ease: 2.5, reps: 0, lapses: 0, due: null, firstSeen: null }
  all[id] = { ...cur, ...patch, updatedAt: new Date().toISOString() }
  saveReviews(all)
}

// 標記／取消「已熟記」：已熟記的卡不會再進入複習
export function setMastered(id, mastered) {
  const all = loadReviews()
  const cur = all[id] || { id, interval: 0, ease: 2.5, reps: 0, lapses: 0, due: null, firstSeen: null }
  all[id] = { ...cur, mastered, updatedAt: new Date().toISOString() }
  saveReviews(all)
}

// 例句已產生（或本來就有例句）的字，自動取消「想了解」標記；回傳是否有改動
// 用新的 updatedAt 寫入，同步時才會蓋過雲端與其他裝置上較舊的標記
export function clearAnsweredWants() {
  const all = loadReviews()
  const wanted = Object.values(all).filter((r) => r.want)
  if (!wanted.length) return false
  const hasExample = new Set(loadCards().filter((w) => w.example).map((w) => w.id))
  const now = new Date().toISOString()
  let changed = false
  for (const r of wanted) {
    if (!hasExample.has(r.id)) continue
    all[r.id] = { ...r, want: false, updatedAt: now }
    changed = true
  }
  if (changed) saveReviews(all)
  return changed
}

export function isMastered(reviews, id) {
  return !!reviews[id]?.mastered
}

// 所有可複習的卡片：內建單字 id 為 "w:單字"，自訂單字 id 為 "c:uuid"
// examples.json 的例句也是 Claude 寫的，同樣標「AI」
const builtInBase = allWords.map((w) => ({
  ...w,
  ...(examples[w.word] && { ...examples[w.word], aiExample: true }),
  id: `w:${w.word.toLowerCase()}`,
  source: 'builtin',
}))

// 「想了解」由 Claude 產生的例句（同步時從雲端 word_examples 下載），補在沒有例句的字上
function withAiExample(w, ai) {
  if (w.example) return w
  const e = ai[w.word.toLowerCase()]
  return e ? { ...w, example: e.example, exampleZh: e.exampleZh, aiExample: true } : w
}

// source：all / custom / TSL / NGSL
export function loadCards(source = 'all') {
  const ai = load('wordExamples', {})
  const custom = loadCustomWords().map((w) =>
    withAiExample({ ...w, id: `c:${w.id}`, source: 'custom', list: '自訂' }, ai),
  )
  if (source === 'custom') return custom
  const builtIn = builtInBase.map((w) => withAiExample(w, ai))
  const tsl = builtIn.filter((w) => w.list === 'TSL')
  const ngsl = builtIn.filter((w) => w.list === 'NGSL')
  if (source === 'TSL') return tsl
  if (source === 'NGSL') return ngsl
  // 「全部」時 TSL（多益字）與 NGSL（常用字）依頻率交錯排列，新卡才不會一直是 the、be、and
  const mixed = []
  for (let i = 0; i < Math.max(tsl.length, ngsl.length); i++) {
    if (tsl[i]) mixed.push(tsl[i])
    if (ngsl[i]) mixed.push(ngsl[i])
  }
  return [...custom, ...mixed]
}
